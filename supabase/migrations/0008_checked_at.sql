-- Lets the public see when a live post last passed automatic review, for the "Checked by Vybify" badge.
-- Null when its latest check didn't pass. Only the date: the rest of review.jobs stays private.
create or replace view public.launches as
  select id, slug, type, name, tagline, url, github, tags, body, built_with,
         kind, install, image_url, maker_name, published_at,
         (select case when j.outcome = 'approve' then j.finished_at end
            from review.jobs j
            where j.submission_id = submissions.id and j.outcome in ('approve', 'reject', 'unreachable')
            order by j.id desc limit 1) as checked_at
  from public.submissions
  where status = 'approved' and slug is not null;
