-- M1 Task 3: tenant context helpers and RLS policies.
-- Tenant context is read from profiles on every statement, not from JWT claims (roadmap A3), so
-- deactivation, role changes and suspension take effect immediately.
-- Policies call helpers as (select app.fn()) so Postgres evaluates them once per statement.
-- Rule for every later migration: tenant tables use institute_id = (select app.current_institute_id()).

-- The caller's institute, or NULL when the profile is inactive/missing or the institute is suspended.
create or replace function app.current_institute_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.institute_id
  from public.profiles p
  join public.institutes i on i.id = p.institute_id
  where p.id = auth.uid()
    and p.is_active
    and i.status = 'active'
$$;

-- Named current_user_role because current_role is a reserved SQL keyword.
create or replace function app.current_user_role()
returns app.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  left join public.institutes i on i.id = p.institute_id
  where p.id = auth.uid()
    and p.is_active
    and (p.role = 'platform_owner' or i.status = 'active')
$$;

create or replace function app.is_platform_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(app.current_user_role() = 'platform_owner', false)
$$;

-- True when the caller has a live tenant context and one of the given roles.
create or replace function app.has_role(variadic p_roles app.user_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.current_institute_id() is not null
     and coalesce(app.current_user_role() = any (p_roles), false)
$$;

grant execute on function app.current_institute_id() to anon, authenticated;
grant execute on function app.current_user_role() to anon, authenticated;
grant execute on function app.is_platform_owner() to anon, authenticated;
grant execute on function app.has_role(app.user_role[]) to anon, authenticated;

-- institutes ---------------------------------------------------------------
create policy institutes_select on public.institutes
  for select to authenticated
  using (id = (select app.current_institute_id()) or (select app.is_platform_owner()));

-- Institute self-edit (branding) arrives in M8; until then only the platform owner writes.
create policy institutes_platform_write on public.institutes
  for all to authenticated
  using ((select app.is_platform_owner()))
  with check ((select app.is_platform_owner()));

-- profiles -----------------------------------------------------------------
-- Writes go through security-definer RPCs (membership) or the service role (invites, scripts).
create policy profiles_select_self on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    and ((select app.current_institute_id()) is not null or (select app.is_platform_owner()))
  );

create policy profiles_select_institute_staff on public.profiles
  for select to authenticated
  using (
    institute_id = (select app.current_institute_id())
    and (select app.has_role('owner', 'admin', 'accountant', 'teacher'))
  );

create policy profiles_select_platform on public.profiles
  for select to authenticated
  using ((select app.is_platform_owner()));

-- institute_settings -------------------------------------------------------
create policy institute_settings_select on public.institute_settings
  for select to authenticated
  using (institute_id = (select app.current_institute_id()) or (select app.is_platform_owner()));

create policy institute_settings_update on public.institute_settings
  for update to authenticated
  using (institute_id = (select app.current_institute_id()) and (select app.has_role('owner', 'admin')))
  with check (institute_id = (select app.current_institute_id()) and (select app.has_role('owner', 'admin')));

-- plans --------------------------------------------------------------------
create policy plans_select on public.plans
  for select to authenticated
  using (
    (select app.is_platform_owner())
    or id = (select i.plan_id from public.institutes i where i.id = (select app.current_institute_id()))
  );

create policy plans_platform_write on public.plans
  for all to authenticated
  using ((select app.is_platform_owner()))
  with check ((select app.is_platform_owner()));

-- institute_counters: no policies on purpose; only app.next_counter (security definer) touches it.
