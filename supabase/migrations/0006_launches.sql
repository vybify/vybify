-- Launches: an approved submission becomes a public page straight away.
-- Also stops people approving their own submissions and claims.
begin;

alter table public.submissions
  add column slug text unique,
  add column image_url text,
  add column maker_name text,
  add column published_at timestamptz;

-- Older submissions sometimes hold a full GitHub link; store it as owner/repo.
update public.submissions
  set github = regexp_replace(regexp_replace(btrim(github), '^https?://(www\.)?github\.com/', '', 'i'), '(\.git)?/*$', '')
  where github ~* '^https?://(www\.)?github\.com/';

alter table public.submissions
  add constraint submissions_name_len check (char_length(btrim(name)) between 1 and 80),
  add constraint submissions_tagline_set check (btrim(tagline) <> ''),
  add constraint submissions_url_http check (url ~* '^https?://[a-z0-9._-]+\.[a-z0-9-]+(:[0-9]{1,5})?([/?#][^[:space:]]*)?$' and char_length(url) <= 2048),
  add constraint submissions_image_https check (image_url is null or (image_url ~* '^https://[^[:space:]]+$' and char_length(image_url) <= 2048)),
  add constraint submissions_github_repo check (github is null or (github ~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$' and char_length(github) <= 200)),
  add constraint submissions_body_len check (body is null or char_length(body) <= 5000),
  add constraint submissions_install_len check (install is null or char_length(install) <= 500),
  add constraint submissions_maker_len check (maker_name is null or char_length(maker_name) <= 80),
  -- The form allows 5 tags; this is looser because older submissions have more.
  add constraint submissions_lists_len check (
    cardinality(tags) <= 30 and char_length(array_to_string(tags, ',')) <= 600
    and cardinality(built_with) <= 12 and char_length(array_to_string(built_with, ',')) <= 400
  );

-- Anything approved under the old system never had a page, so send it back for review.
update public.submissions set status = 'pending' where status = 'approved';

-- One live page per link, and one waiting submission per person per link.
create unique index submissions_live_url on public.submissions ((regexp_replace(regexp_replace(url, '^https?://(www\.)?', '', 'i'), '/+$', '')))
  where status = 'approved';
create unique index submissions_pending_url on public.submissions (user_id, (regexp_replace(regexp_replace(url, '^https?://(www\.)?', '', 'i'), '/+$', '')))
  where status = 'pending';

-- Page addresses are never reused, so a removed post's links can't end up on someone else's.
create table public.launch_slugs (slug text primary key);
alter table public.launch_slugs enable row level security;
revoke all on public.launch_slugs from anon, authenticated;

create function public.moderate_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base text;
  candidate text;
  n int := 1;
begin
  if tg_op = 'INSERT' then
    -- A fresh id every time: approving by id can never hit a swapped-in replacement.
    new.id := gen_random_uuid();
    new.user_id := coalesce(auth.uid(), new.user_id);
    if new.type <> 'skill' then
      new.kind := null;
      new.install := null;
    end if;
    new.status := 'pending';
    new.reviewer_note := null;
    new.slug := null;
    new.published_at := null;
    new.created_at := now();
    -- Queue one person's inserts so the limit can't be raced.
    perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
    if (select count(*) from public.submissions
        where user_id = new.user_id and status = 'pending') >= 10 then
      raise exception 'You already have 10 submissions waiting for review.';
    end if;
    return new;
  end if;

  -- Backstop: nobody but an admin can touch moderation fields.
  if auth.uid() is not null and public.is_admin() is not true then
    new.status := old.status;
    new.reviewer_note := old.reviewer_note;
    new.slug := old.slug;
    new.published_at := old.published_at;
    new.user_id := old.user_id;
    new.created_at := old.created_at;
    return new;
  end if;

  if new.status = 'approved' and old.status <> 'approved' then
    if new.slug is null then
      base := btrim(left(btrim(regexp_replace(lower(new.name), '[^a-z0-9]+', '-', 'g'), '-'), 60), '-');
      if base = '' then base := 'launch'; end if;
      candidate := base;
      loop
        insert into public.launch_slugs values (candidate) on conflict do nothing;
        exit when found;
        n := n + 1;
        candidate := base || '-' || n;
      end loop;
      new.slug := candidate;
    end if;
    new.published_at := coalesce(new.published_at, now());
  end if;
  return new;
end;
$$;

create trigger submissions_moderate
  before insert or update on public.submissions
  for each row execute function public.moderate_submission();

-- Posts can't be edited once sent, so what gets approved is exactly what was reviewed.
drop policy "users can update own pending submissions" on public.submissions;

-- Makers can take down their own listing at any time.
drop policy "users can delete own pending submissions" on public.submissions;
create policy "users can delete own submissions"
  on public.submissions for delete
  using (auth.uid() = user_id);

-- What the public can see: approved rows only, without account ids or review notes.
create view public.launches as
  select id, slug, type, name, tagline, url, github, tags, body, built_with,
         kind, install, image_url, maker_name, published_at
  from public.submissions
  where status = 'approved' and slug is not null;
revoke all on public.launches from public, anon, authenticated;
grant select on public.launches to anon, authenticated;

-- Claims: always start as pending, and take the GitHub name from the verified
-- sign-in rather than from anything the browser sends.
create function public.moderate_claim()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.id := gen_random_uuid();
  new.user_id := coalesce(auth.uid(), new.user_id);
  new.status := 'pending';
  new.reviewer_note := null;
  select i.identity_data->>'user_name' into new.github_username
    from auth.identities i
    where i.user_id = new.user_id and i.provider = 'github'
    limit 1;
  if new.github_username is null then
    raise exception 'Sign in with GitHub to claim a listing.';
  end if;
  return new;
end;
$$;

create trigger claims_moderate
  before insert on public.claims
  for each row execute function public.moderate_claim();

-- Waiting and rejected claims are private to the claimant and admins.
drop policy "Anyone can read claims" on public.claims;
create policy "Read approved or own claims" on public.claims for select
  using (status = 'approved' or auth.uid() = user_id or public.is_admin());

create unique index claims_one_owner on public.claims (entry_type, entry_slug)
  where status = 'approved';

commit;
