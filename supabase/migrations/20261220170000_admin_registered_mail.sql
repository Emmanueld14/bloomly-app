-- Admins can see registered mail and change only the opt-in preference.
-- Additive: grants a column select, adds one select policy, adds one function.
-- Does not drop tables, columns, or policies. Does not delete rows.
-- Does not grant unsubscribe_token, and does not send email.

grant select (email, name, unsubscribed_at)
  on table public.subscribers
  to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'subscribers'
      and policyname = 'subscribers_admin_select_address'
  ) then
    create policy subscribers_admin_select_address
      on public.subscribers
      for select
      to authenticated
      using ((select public.is_admin()));
  end if;
end $$;

comment on policy subscribers_admin_select_address on public.subscribers is
  'Admins may read subscriber addresses. unsubscribe_token stays ungranted.';

-- Updates an address that is already registered. Never inserts a row.
create or replace function public.admin_set_registered_mail_preference(
  target_email text,
  opted_in boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized text;
  known boolean;
begin
  if not public.is_admin() then
    raise exception 'Admin access is required.'
      using errcode = '42501';
  end if;

  if opted_in is null then
    raise exception 'Choose opted in or unsubscribed.'
      using errcode = '22023';
  end if;

  normalized := lower(btrim(coalesce(target_email, '')));
  if normalized = '' or position('@' in normalized) = 0 or normalized ~ '[[:space:]]' then
    raise exception 'That address is not valid.'
      using errcode = '22023';
  end if;

  select
    exists (
      select 1
      from public.profiles
      where lower(btrim(email)) = normalized
    )
    or exists (
      select 1
      from public.subscribers
      where lower(btrim(email)) = normalized
    )
  into known;

  if not known then
    raise exception 'That address is not registered.'
      using errcode = 'P0002';
  end if;

  update public.profiles
  set email_notifications = opted_in
  where lower(btrim(email)) = normalized;

  if opted_in then
    update public.subscribers
    set unsubscribed_at = null
    where lower(btrim(email)) = normalized;
  else
    update public.subscribers
    set unsubscribed_at = coalesce(unsubscribed_at, pg_catalog.now())
    where lower(btrim(email)) = normalized;
  end if;
end;
$$;

revoke all on function public.admin_set_registered_mail_preference(text, boolean)
  from public, anon, authenticated;
grant execute on function public.admin_set_registered_mail_preference(text, boolean)
  to authenticated;

comment on function public.admin_set_registered_mail_preference(text, boolean) is
  'Admin-only. Sets email_notifications and unsubscribed_at for an address that already exists. Does not send email or reveal unsubscribe tokens.';

notify pgrst, 'reload schema';
