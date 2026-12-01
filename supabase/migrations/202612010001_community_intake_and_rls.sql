-- Community intake, comment review, and tighter public permissions.
-- Safe to re-run. Does not delete rows, tables, or existing comments.
-- Apply in the Supabase SQL editor. New story and get-involved forms
-- write to the tables created here; until this runs, those forms return
-- a visible error instead of publishing anything.

-- ---------------------------------------------------------------------------
-- Stories: private until an admin approves them. Never publicly readable.
-- ---------------------------------------------------------------------------
create table if not exists public.story_submissions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  is_anonymous boolean not null default false,
  author_name text,
  email text,
  consent boolean not null default false,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.story_submissions drop constraint if exists story_submissions_status_check;
alter table public.story_submissions
  add constraint story_submissions_status_check
  check (status in ('pending', 'approved', 'declined'));

create index if not exists story_submissions_status_created_idx
  on public.story_submissions (status, created_at desc);

alter table public.story_submissions enable row level security;

drop policy if exists story_submissions_insert_public on public.story_submissions;
create policy story_submissions_insert_public
on public.story_submissions
for insert
to anon, authenticated
with check (
  consent is true
  and status = 'pending'
  and char_length(btrim(title)) between 3 and 140
  and char_length(btrim(body)) between 40 and 8000
  and (
    email is null
    or email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  )
  and (
    (is_anonymous is true and author_name is null)
    or (
      is_anonymous is false
      and author_name is not null
      and char_length(btrim(author_name)) between 2 and 80
    )
  )
);

drop policy if exists story_submissions_select_admin on public.story_submissions;
create policy story_submissions_select_admin
on public.story_submissions
for select
to authenticated
using (public.is_admin());

drop policy if exists story_submissions_update_admin on public.story_submissions;
create policy story_submissions_update_admin
on public.story_submissions
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

grant insert on table public.story_submissions to anon, authenticated;
grant select, update on table public.story_submissions to authenticated;

-- ---------------------------------------------------------------------------
-- Feedback, writer interest, volunteering, and programme interest.
-- ---------------------------------------------------------------------------
create table if not exists public.community_messages (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  name text,
  email text not null,
  subject text,
  message text not null,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

alter table public.community_messages drop constraint if exists community_messages_kind_check;
alter table public.community_messages
  add constraint community_messages_kind_check
  check (kind in ('feedback', 'writer', 'volunteer', 'programme'));

alter table public.community_messages drop constraint if exists community_messages_status_check;
alter table public.community_messages
  add constraint community_messages_status_check
  check (status in ('new', 'reviewed', 'closed'));

create index if not exists community_messages_kind_status_idx
  on public.community_messages (kind, status, created_at desc);

alter table public.community_messages enable row level security;

drop policy if exists community_messages_insert_public on public.community_messages;
create policy community_messages_insert_public
on public.community_messages
for insert
to anon, authenticated
with check (
  status = 'new'
  and kind in ('feedback', 'writer', 'volunteer', 'programme')
  and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  and char_length(btrim(message)) between 10 and 4000
  and (name is null or char_length(btrim(name)) between 2 and 80)
  and (subject is null or char_length(btrim(subject)) between 2 and 120)
);

drop policy if exists community_messages_select_admin on public.community_messages;
create policy community_messages_select_admin
on public.community_messages
for select
to authenticated
using (public.is_admin());

drop policy if exists community_messages_update_admin on public.community_messages;
create policy community_messages_update_admin
on public.community_messages
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

grant insert on table public.community_messages to anon, authenticated;
grant select, update on table public.community_messages to authenticated;

-- ---------------------------------------------------------------------------
-- Comments: new comments wait for review. Existing rows stay as they are.
-- Authors can still read their own pending comment so the form can confirm it.
-- ---------------------------------------------------------------------------
alter table public.comments drop constraint if exists comments_status_check;
alter table public.comments
  add constraint comments_status_check
  check (status in ('visible', 'hidden', 'pending'));

alter table public.comments alter column status set default 'pending';

drop policy if exists comments_insert_authenticated on public.comments;
create policy comments_insert_authenticated
on public.comments
for insert
to authenticated
with check (
  user_id = auth.uid()
  and char_length(btrim(post_id)) > 0
  and char_length(btrim(text)) > 0
  and char_length(text) <= 4000
  and coalesce(status, 'pending') = 'pending'
);

drop policy if exists comments_select_own on public.comments;
create policy comments_select_own
on public.comments
for select
to authenticated
using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Likes: the public count is derived from user_post_likes.
-- Clients can no longer set an arbitrary count.
-- ---------------------------------------------------------------------------
create or replace function public.sync_like_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target text;
  total integer;
begin
  target := coalesce(new.post_id, old.post_id);
  select count(*)::integer into total
  from public.user_post_likes
  where post_id = target;

  insert into public.likes (post_id, count)
  values (target, total)
  on conflict (post_id) do update
    set count = excluded.count,
        updated_at = now();

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sync_like_count on public.user_post_likes;
create trigger trg_sync_like_count
after insert or delete on public.user_post_likes
for each row
execute function public.sync_like_count();

drop policy if exists likes_insert_public on public.likes;
drop policy if exists likes_update_public on public.likes;
drop policy if exists likes_insert_authenticated on public.likes;
drop policy if exists likes_update_authenticated on public.likes;

revoke insert, update, delete on table public.likes from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Profiles: signed-in members can read their own row (including email).
-- Admins can read every row. Everyone else uses public_profiles (no email).
-- ---------------------------------------------------------------------------
drop policy if exists profiles_select_authenticated on public.profiles;
drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin
on public.profiles
for select
to authenticated
using (id = auth.uid() or public.is_admin());

notify pgrst, 'reload schema';
