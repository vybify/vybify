-- Automatic review: nobody has to work a queue.
--
-- Every minute the database picks up waiting posts and asks vybify.com/api/review
-- about each one, passing a one-time code. The site uses the code to read the post,
-- checks it, and answers in the same request. Only answers to requests the database
-- itself made are ever acted on, so there is no key to store or leak.
--
-- Switch: update review.settings set mode = 'off' | 'rehearse' | 'on';
-- 'rehearse' records decisions in review.jobs without acting on them.
begin;

create extension if not exists pg_net;
create extension if not exists pg_cron;

create schema review;
revoke all on schema review from public, anon, authenticated;

create table review.settings (
  only_row boolean primary key default true check (only_row),
  mode text not null default 'rehearse' check (mode in ('off', 'rehearse', 'on')),
  endpoint text not null default 'https://vybify.com/api/review',
  daily_max int not null default 60
);
insert into review.settings default values;

-- No foreign keys: the history has to outlive a deleted post, or deleting would reset limits.
create table review.jobs (
  id bigint generated always as identity primary key,
  submission_id uuid not null,
  user_id uuid not null,
  is_recheck boolean not null,
  nonce uuid not null unique default gen_random_uuid(),
  request_id bigint,
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  finished_at timestamptz,
  outcome text check (outcome in ('approve', 'reject', 'unreachable', 'error')),
  category text,
  note text,
  details jsonb,
  applied boolean not null default false,
  turned_away boolean not null default false
);
create index review_jobs_submission on review.jobs (submission_id, id desc);
create index review_jobs_user on review.jobs (user_id, created_at);

create table review.posts (
  user_id uuid not null,
  created_at timestamptz not null default now()
);
create index review_posts_user on review.posts (user_id, created_at);

-- Limits that deleting a post can't get around.
create function review.limit_posts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from review.posts
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 5 then
    raise exception 'You can post 5 projects a day. Come back tomorrow for the next one.';
  end if;
  if (select count(distinct submission_id) from review.jobs
      where user_id = new.user_id and turned_away and outcome = 'reject'
        and category in ('spam', 'unsafe') and created_at > now() - interval '30 days') >= 3 then
    raise exception 'Posting is paused on this account because several posts looked like spam.';
  end if;
  insert into review.posts (user_id) values (new.user_id);
  return new;
end;
$$;

-- Runs after submissions_moderate (triggers fire in name order), which sets user_id and takes the per-person lock.
create trigger submissions_z_limit
  before insert on public.submissions
  for each row execute function review.limit_posts();

-- The site trades a one-time code for the post it should check.
create function public.review_payload(p_nonce uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  j review.jobs;
begin
  update review.jobs set opened_at = now()
    where nonce = p_nonce and opened_at is null and finished_at is null
      and created_at > now() - interval '5 minutes'
    returning * into j;
  if not found then return null; end if;
  return (
    select jsonb_build_object(
      'type', s.type, 'name', s.name, 'tagline', s.tagline, 'url', s.url, 'github', s.github,
      'tags', s.tags, 'body', s.body, 'built_with', s.built_with, 'kind', s.kind,
      'install', s.install, 'image_url', s.image_url, 'maker_name', s.maker_name,
      'posts_by_maker_30d', (select count(*) from public.submissions o
        where o.user_id = s.user_id and o.created_at > now() - interval '30 days')
    ) from public.submissions s where s.id = j.submission_id);
end;
$$;
revoke all on function public.review_payload(uuid) from public;
grant execute on function public.review_payload(uuid) to anon, authenticated;

create function review.apply(p_job bigint)
returns void
language plpgsql
set search_path = ''
as $$
declare
  j review.jobs;
  s public.submissions;
  bad int;
  refused int;
begin
  select * into j from review.jobs where id = p_job;
  update review.jobs set applied = true where id = p_job;
  select * into s from public.submissions where id = j.submission_id for update;
  if not found then return; end if;

  if not j.is_recheck then
    if s.status <> 'pending' then return; end if;
    if j.outcome = 'approve' then
      begin
        update public.submissions set status = 'approved', reviewer_note = null,
          image_url = case when coalesce(j.details->>'picture', 'ok') = 'ok' then image_url end
          where id = s.id;
      exception when unique_violation then
        update public.submissions set status = 'rejected', reviewer_note = 'This link is already on Vybify.' where id = s.id;
      end;
    elsif j.outcome = 'reject' then
      update public.submissions set status = 'rejected', reviewer_note = j.note where id = s.id;
      update review.jobs set turned_away = true where id = j.id;
    elsif j.outcome = 'unreachable' then
      select count(*) into bad from review.jobs where submission_id = s.id and outcome = 'unreachable';
      if bad >= 3 then
        update public.submissions set status = 'rejected', reviewer_note = j.note where id = s.id;
      end if;
    end if;
    return;
  end if;

  -- Live posts only come down after several bad checks in a row, a day apart.
  if s.status <> 'approved' then return; end if;
  if j.outcome = 'approve' then
    if s.image_url is not null and (j.details->>'picture' = 'bad' or (j.details->>'picture' = 'unknown' and
      (select p.details->>'picture' from review.jobs p
        where p.submission_id = s.id and p.id < j.id and p.outcome = 'approve' order by p.id desc limit 1) = 'unknown')) then
      update public.submissions set image_url = null where id = s.id;
    end if;
    return;
  end if;
  select count(*), count(*) filter (where b.outcome = 'reject') into bad, refused from review.jobs b
    where b.submission_id = s.id and b.is_recheck and b.outcome in ('reject', 'unreachable')
      and b.id > coalesce((select max(id) from review.jobs g where g.submission_id = s.id and g.outcome = 'approve'), 0);
  if refused >= 2 or bad >= 4 then
    update public.submissions set status = 'rejected', reviewer_note = 'Taken down. ' || j.note where id = s.id;
    update review.jobs set turned_away = true where id = j.id;
  end if;
end;
$$;

create function review.tick()
returns void
language plpgsql
set search_path = ''
as $$
declare
  cfg review.settings;
  j record;
  s record;
  answer jsonb;
  room int;
  sent int := 0;
  new_id bigint;
  new_nonce uuid;
begin
  if not pg_try_advisory_xact_lock(hashtext('review.tick')) then return; end if;
  select * into cfg from review.settings;

  -- 1. Collect answers.
  for j in
    select o.id, o.created_at, r.id as response_id, r.status_code, r.content, r.error_msg
    from review.jobs o left join net._http_response r on r.id = o.request_id
    where o.finished_at is null
  loop
    if j.response_id is null and j.created_at > now() - interval '5 minutes' then continue; end if;
    begin
      answer := case when j.status_code = 200 then j.content::jsonb end;
    exception when others then
      answer := null;
    end;
    if coalesce(answer->>'outcome' in ('approve', 'reject', 'unreachable'), false) then
      update review.jobs set finished_at = now(), outcome = answer->>'outcome',
        category = left(answer->>'category', 40), note = left(answer->>'note', 400), details = answer->'details'
        where id = j.id;
    else
      update review.jobs set finished_at = now(), outcome = 'error', applied = true,
        details = jsonb_build_object('status', j.status_code, 'error', coalesce(j.error_msg, left(j.content, 500), 'no answer'))
        where id = j.id;
    end if;
  end loop;

  -- 2. Act on them, including fresh decisions from a rehearsal.
  if cfg.mode = 'on' then
    for j in select id from review.jobs
      where finished_at > now() - interval '1 day' and not applied order by id loop
      perform review.apply(j.id);
    end loop;
  end if;

  -- 3. Send the next posts out: waiting ones first, then a weekly recheck of live ones.
  if cfg.mode = 'off' then return; end if;
  room := cfg.daily_max - (select count(*) from review.jobs where created_at > now() - interval '1 day');
  for s in
    select p.id, p.user_id, p.status = 'approved' as recheck
    from public.submissions p
    left join lateral (
      select l.*, (select count(*) from review.jobs e where e.submission_id = p.id and e.outcome = 'error') as errors
      from review.jobs l where l.submission_id = p.id order by l.id desc limit 1
    ) last on true
    where case p.status
      when 'pending' then last.id is null
        or (cfg.mode = 'on' and not last.applied and last.finished_at < now() - interval '1 day')
        or (last.outcome = 'error' and last.finished_at < now() - least(last.errors * last.errors * interval '5 minutes', interval '1 day'))
        or (last.outcome = 'unreachable' and last.applied and last.finished_at < now() - interval '4 hours')
      when 'approved' then cfg.mode = 'on' and (last.id is null or (last.finished_at is not null and
        last.finished_at < now() - case when last.outcome = 'approve' then interval '7 days' else interval '1 day' end))
      else false end
    order by (p.status = 'approved'), greatest(p.created_at, last.finished_at)
    limit least(greatest(room, 0), 4)
  loop
    -- Rechecks only use quiet minutes, and leave most of the day's allowance for new posts.
    if s.recheck and (sent > 0 or room <= cfg.daily_max / 2) then exit; end if;
    insert into review.jobs (submission_id, user_id, is_recheck) values (s.id, s.user_id, s.recheck)
      returning id, nonce into new_id, new_nonce;
    update review.jobs set request_id = net.http_post(
      url := cfg.endpoint,
      body := jsonb_build_object('nonce', new_nonce),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 150000
    ) where id = new_id;
    sent := sent + 1;
  end loop;
end;
$$;

alter table review.settings enable row level security;
alter table review.jobs enable row level security;
alter table review.posts enable row level security;
revoke all on all tables in schema review from public, anon, authenticated;
revoke all on all functions in schema review from public, anon, authenticated;

select cron.schedule('review-posts', '* * * * *', 'select review.tick()');

commit;
