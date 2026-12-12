-- Does not drop or replace posts_authenticated_select.
-- Restrictive policies are AND-ed with the existing permissive select.
do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'posts'
      and policyname = 'posts_select_published_or_admin'
  ) then
    create policy posts_select_published_or_admin
    on public.posts
    as restrictive
    for select
    to authenticated
    using (
      (select public.is_admin())
      or (
        coalesce(published, false) = true
        and coalesce(status, 'draft') = 'published'
        and (published_at is null or published_at <= now())
      )
    );
  end if;
end $$;
