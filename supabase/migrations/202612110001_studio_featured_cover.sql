-- Homepage feature flag and cover theme for Bloomly Studio.
-- Safe to re-run. The studio also stores the same choices on posts.tags
-- (featured, cover:<id>, anonymous) so the public site works before this runs.

alter table public.posts
  add column if not exists featured boolean not null default false,
  add column if not exists cover_theme text,
  add column if not exists author_anonymous boolean not null default false;

create unique index if not exists posts_one_homepage_feature
  on public.posts ((true))
  where featured = true;

notify pgrst, 'reload schema';
