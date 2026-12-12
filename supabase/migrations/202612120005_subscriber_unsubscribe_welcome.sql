-- One-click unsubscribe tokens and a single account-welcome marker.
-- Adds columns only. Does not drop tables, columns, policies, or rows.

alter table public.subscribers
  add column if not exists unsubscribe_token uuid;

update public.subscribers
set unsubscribe_token = gen_random_uuid()
where unsubscribe_token is null;

alter table public.subscribers
  alter column unsubscribe_token set default gen_random_uuid();

alter table public.subscribers
  alter column unsubscribe_token set not null;

create unique index if not exists subscribers_unsubscribe_token_key
  on public.subscribers (unsubscribe_token);

alter table public.subscribers
  add column if not exists unsubscribed_at timestamptz;

alter table public.profiles
  add column if not exists welcome_email_sent_at timestamptz;
