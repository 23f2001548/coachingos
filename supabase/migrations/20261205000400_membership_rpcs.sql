-- M1 Task 5: audited membership changes for institute staff.
-- Error contract (mapped in src/features/staff/actions.ts):
--   42501 forbidden        caller not owner/admin, target outside caller's institute, or owner-level
--                          change by a non-owner
--   22023 invalid_role     new role, or target's current role, is not a staff role
--   22023 reason_required  blank reason
--   P0001 last_owner       change would leave the institute with no active owner

create or replace function app.is_staff_role(p_role app.user_role)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_role in ('owner', 'admin', 'accountant', 'teacher')
$$;

-- Shared checks; returns the locked target row. Locks every owner row of the institute first, in id
-- order, so two concurrent owner demotions serialise instead of both passing the last-owner check.
create or replace function app.lock_member_for_change(p_profile_id uuid, p_reason text)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_institute uuid := app.current_institute_id();
  v_caller app.user_role := app.current_user_role();
  v_target public.profiles;
begin
  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  if v_institute is null or v_caller is null or v_caller not in ('owner', 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  perform 1 from public.profiles
   where institute_id = v_institute and role = 'owner'
   order by id
   for update;

  select * into v_target
    from public.profiles
   where id = p_profile_id and institute_id = v_institute
   for update;

  -- Same error for "not found" and "other institute": never reveal whether an id exists.
  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if not app.is_staff_role(v_target.role) then
    raise exception 'invalid_role' using errcode = '22023';
  end if;

  if v_target.role = 'owner' and v_caller <> 'owner' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return v_target;
end;
$$;

create or replace function app.assert_not_last_owner(p_institute uuid, p_excluding uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles
     where institute_id = p_institute
       and role = 'owner'
       and is_active
       and id <> p_excluding
  ) then
    raise exception 'last_owner' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function app.lock_member_for_change(uuid, text) from public, anon, authenticated;
revoke execute on function app.assert_not_last_owner(uuid, uuid) from public, anon, authenticated;

create or replace function public.change_member_role(
  p_profile_id uuid,
  p_new_role app.user_role,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.profiles;
begin
  v_target := app.lock_member_for_change(p_profile_id, p_reason);

  if not app.is_staff_role(p_new_role) then
    raise exception 'invalid_role' using errcode = '22023';
  end if;

  if p_new_role = 'owner' and app.current_user_role() <> 'owner' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if v_target.role = p_new_role then
    return;
  end if;

  if v_target.role = 'owner' and v_target.is_active then
    perform app.assert_not_last_owner(v_target.institute_id, v_target.id);
  end if;

  update public.profiles set role = p_new_role where id = v_target.id;

  perform app.write_audit(
    'member.role_changed', 'profile', v_target.id::text,
    jsonb_build_object('role', v_target.role),
    jsonb_build_object('role', p_new_role),
    btrim(p_reason)
  );
end;
$$;

create or replace function public.set_member_active(
  p_profile_id uuid,
  p_active boolean,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.profiles;
begin
  v_target := app.lock_member_for_change(p_profile_id, p_reason);

  if v_target.is_active = p_active then
    return;
  end if;

  if not p_active and v_target.role = 'owner' then
    perform app.assert_not_last_owner(v_target.institute_id, v_target.id);
  end if;

  update public.profiles set is_active = p_active where id = v_target.id;

  perform app.write_audit(
    case when p_active then 'member.activated' else 'member.deactivated' end,
    'profile', v_target.id::text,
    jsonb_build_object('is_active', v_target.is_active),
    jsonb_build_object('is_active', p_active),
    btrim(p_reason)
  );
end;
$$;

revoke execute on function public.change_member_role(uuid, app.user_role, text) from public, anon;
revoke execute on function public.set_member_active(uuid, boolean, text) from public, anon;
grant execute on function public.change_member_role(uuid, app.user_role, text) to authenticated;
grant execute on function public.set_member_active(uuid, boolean, text) to authenticated;
