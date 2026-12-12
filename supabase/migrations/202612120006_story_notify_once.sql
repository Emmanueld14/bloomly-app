-- One-time new-story email marker, and opt-in for registered readers.
-- Adds columns only. Does not drop tables, columns, policies, or rows.

alter table public.posts
  add column if not exists notified_at timestamptz;

comment on column public.posts.notified_at is
  'When the one-time new-story email was accepted. Null means it has not been sent.';

alter table public.profiles
  add column if not exists email_notifications boolean not null default true;

comment on column public.profiles.email_notifications is
  'Registered readers receive new-story email unless this is false.';

notify pgrst, 'reload schema';
