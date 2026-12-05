-- M2 Task 5: every write to students, guardians, batches and enrollments (roadmap A4).
-- Each RPC checks the caller is an owner or admin of a live institute, runs in one transaction and
-- writes the audit log. Error contract (message = code):
--   forbidden 42501 · invalid_input / reason_required 22023
--   not_found / batch_full / already_enrolled / not_enrolled / same_batch /
--   capacity_below_enrolled / last_guardian / name_taken / student_inactive /
--   guardian_already_linked P0001
-- A row in another institute raises not_found, never forbidden, so ids reveal nothing.
-- src/lib/demo/records.ts mirrors these rules for demo mode; keep them in step.

-- Internal helpers (not callable by clients) ------------------------------------------------------

-- The caller's institute when they are an active owner or admin; raises forbidden otherwise.
create or replace function app.require_manager()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.has_role('owner', 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return app.current_institute_id();
end;
$$;

create or replace function app.today_ist()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

-- `{YYYY}-{seq}`: zero-padded to 4 digits, never truncated (same as src/lib/roll-number.ts).
create or replace function app.format_roll_number(p_year integer, p_seq bigint)
returns text
language sql
immutable
set search_path = ''
as $$
  select p_year::text || '-' || case when p_seq < 10000 then lpad(p_seq::text, 4, '0') else p_seq::text end
$$;

-- Locks and returns the student, or raises not_found.
create or replace function app.lock_student(p_institute uuid, p_student uuid)
returns public.students
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.students;
begin
  select * into v_row from public.students
   where id = p_student and institute_id = p_institute
   for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  return v_row;
end;
$$;

-- Opens an enrollment after locking the batch row, so two concurrent enrollments cannot both take
-- the last seat.
create or replace function app.enroll_row(p_institute uuid, p_student uuid, p_batch uuid, p_on date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_capacity integer;
  v_id uuid;
begin
  if p_on is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  select capacity into v_capacity from public.batches
   where id = p_batch and institute_id = p_institute
   for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.enrollments
     where student_id = p_student and batch_id = p_batch and ended_on is null
  ) then
    raise exception 'already_enrolled' using errcode = 'P0001';
  end if;

  if v_capacity is not null and (
    select count(*) from public.enrollments where batch_id = p_batch and ended_on is null
  ) >= v_capacity then
    raise exception 'batch_full' using errcode = 'P0001';
  end if;

  insert into public.enrollments (institute_id, student_id, batch_id, started_on)
  values (p_institute, p_student, p_batch, p_on)
  returning id into v_id;
  return v_id;
end;
$$;

-- Links a guardian (found or created by phone) to a student. At most 3 guardians per student.
create or replace function app.link_guardian_row(
  p_institute uuid,
  p_student uuid,
  p_full_name text,
  p_phone text,
  p_email text,
  p_relation app.guardian_relation,
  p_is_primary boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guardian uuid;
begin
  if p_phone is null or p_relation is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  insert into public.guardians (institute_id, full_name, phone, email)
  values (p_institute, btrim(p_full_name), p_phone, nullif(btrim(p_email), ''))
  on conflict (institute_id, phone) do nothing;

  select id into v_guardian from public.guardians where institute_id = p_institute and phone = p_phone;

  if exists (select 1 from public.student_guardians where student_id = p_student and guardian_id = v_guardian) then
    raise exception 'guardian_already_linked' using errcode = 'P0001';
  end if;
  if (select count(*) from public.student_guardians where student_id = p_student) >= 3 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  if coalesce(p_is_primary, false) then
    update public.student_guardians set is_primary = false where student_id = p_student and is_primary;
  end if;

  insert into public.student_guardians (student_id, guardian_id, institute_id, relation, is_primary)
  values (p_student, v_guardian, p_institute, p_relation, coalesce(p_is_primary, false));
  return v_guardian;
end;
$$;

revoke execute on function app.require_manager() from public, anon, authenticated;
revoke execute on function app.lock_student(uuid, uuid) from public, anon, authenticated;
revoke execute on function app.enroll_row(uuid, uuid, uuid, date) from public, anon, authenticated;
revoke execute on function app.link_guardian_row(uuid, uuid, text, text, text, app.guardian_relation, boolean)
  from public, anon, authenticated;

-- Students ---------------------------------------------------------------------------------------

-- p_guardians: [{ "full_name", "phone", "email", "relation", "is_primary" }], 1–3 entries, one primary.
create or replace function public.create_student(
  p_full_name text,
  p_date_of_birth date,
  p_gender app.gender,
  p_phone text,
  p_address text,
  p_admission_date date,
  p_guardians jsonb,
  p_batch_id uuid default null
)
returns table (id uuid, roll_number text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_inst uuid := app.require_manager();
  v_year integer;
  v_roll text;
  v_id uuid;
  v_guardian jsonb;
begin
  if p_admission_date is null
     or p_guardians is null
     or jsonb_typeof(p_guardians) <> 'array'
     or jsonb_array_length(p_guardians) not between 1 and 3
     or (select count(*) from jsonb_array_elements(p_guardians) g
          where coalesce((g ->> 'is_primary')::boolean, false)) <> 1 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  v_year := extract(year from p_admission_date)::integer;
  v_roll := app.format_roll_number(v_year, app.next_counter(v_inst, 'roll:' || v_year));

  insert into public.students (institute_id, roll_number, full_name, date_of_birth, gender, phone, address, admission_date)
  values (v_inst, v_roll, btrim(p_full_name), p_date_of_birth, p_gender, p_phone, nullif(btrim(p_address), ''), p_admission_date)
  returning students.id into v_id;

  for v_guardian in select value from jsonb_array_elements(p_guardians) loop
    perform app.link_guardian_row(
      v_inst, v_id,
      v_guardian ->> 'full_name',
      v_guardian ->> 'phone',
      v_guardian ->> 'email',
      (v_guardian ->> 'relation')::app.guardian_relation,
      coalesce((v_guardian ->> 'is_primary')::boolean, false)
    );
  end loop;

  if p_batch_id is not null then
    perform app.enroll_row(v_inst, v_id, p_batch_id, p_admission_date);
  end if;

  perform app.write_audit('student.create', 'student', v_id::text, null,
    jsonb_build_object('roll_number', v_roll, 'full_name', btrim(p_full_name), 'batch_id', p_batch_id), null);

  return query select v_id, v_roll;
end;
$$;

create or replace function public.update_student(
  p_id uuid,
  p_full_name text,
  p_date_of_birth date,
  p_gender app.gender,
  p_phone text,
  p_address text,
  p_admission_date date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inst uuid := app.require_manager();
  v_before public.students := app.lock_student(v_inst, p_id);
  v_after public.students;
begin
  if p_admission_date is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  update public.students
     set full_name = btrim(p_full_name),
         date_of_birth = p_date_of_birth,
         gender = p_gender,
         phone = p_phone,
         address = nullif(btrim(p_address), ''),
         admission_date = p_admission_date
   where id = p_id
  returning * into v_after;

  perform app.write_audit('student.update', 'student', p_id::text,
    to_jsonb(v_before) - 'created_at' - 'updated_at',
    to_jsonb(v_after) - 'created_at' - 'updated_at', null);
end;
$$;

-- Leaving `active` closes every open enrollment ('left' for inactive, 'completed' for alumni).
create or replace function public.set_student_status(p_id uuid, p_status app.student_status, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inst uuid := app.require_manager();
  v_student public.students;
begin
  if p_reason is null or length(btrim(p_reason)) < 3 then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  if p_status is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  v_student := app.lock_student(v_inst, p_id);
  if v_student.status = p_status then
    return;
  end if;

  update public.students set status = p_status where id = p_id;

  if p_status <> 'active' then
    update public.enrollments
       set ended_on = greatest(app.today_ist(), started_on),
           end_reason = case p_status when 'alumni' then 'completed' else 'left' end::app.enrollment_end_reason
     where student_id = p_id and ended_on is null;
  end if;

  perform app.write_audit('student.status', 'student', p_id::text,
    jsonb_build_object('status', v_student.status), jsonb_build_object('status', p_status), btrim(p_reason));
end;
$$;

-- Guardians --------------------------------------------------------------------------------------

create or replace function public.link_guardian(
  p_student uuid,
  p_full_name text,
  p_phone text,
  p_email text,
  p_relation app.guardian_relation,
  p_is_primary boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inst uuid := app.require_manager();
  v_guardian uuid;
begin
  perform app.lock_student(v_inst, p_student);
  v_guardian := app.link_guardian_row(v_inst, p_student, p_full_name, p_phone, p_email, p_relation, p_is_primary);
  perform app.write_audit('guardian.link', 'student', p_student::text, null,
    jsonb_build_object('guardian_id', v_guardian, 'is_primary', coalesce(p_is_primary, false)), null);
  return v_guardian;
end;
$$;

-- A student keeps at least one guardian; removing the primary promotes the oldest remaining link.
create or replace function public.unlink_guardian(p_student uuid, p_guardian uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inst uuid := app.require_manager();
  v_was_primary boolean;
begin
  perform app.lock_student(v_inst, p_student);

  select is_primary into v_was_primary from public.student_guardians
   where student_id = p_student and guardian_id = p_guardian;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  if (select count(*) from public.student_guardians where student_id = p_student) <= 1 then
    raise exception 'last_guardian' using errcode = 'P0001';
  end if;

  delete from public.student_guardians where student_id = p_student and guardian_id = p_guardian;

  if v_was_primary then
    update public.student_guardians set is_primary = true
     where student_id = p_student
       and guardian_id = (
         select guardian_id from public.student_guardians
          where student_id = p_student
          order by created_at, guardian_id
          limit 1
       );
  end if;

  perform app.write_audit('guardian.unlink', 'student', p_student::text,
    jsonb_build_object('guardian_id', p_guardian), null, null);
end;
$$;

-- Batches ----------------------------------------------------------------------------------------

-- p_id null creates. p_schedule: [{ "day": 1-7, "start": "HH:MM", "end": "HH:MM" }], at most 14.
-- Teachers are replaced as a set and must be active teachers of the same institute.
create or replace function public.save_batch(
  p_id uuid,
  p_name text,
  p_subjects text[],
  p_schedule jsonb,
  p_capacity integer,
  p_teacher_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inst uuid := app.require_manager();
  v_before public.batches;
  v_id uuid;
  v_teachers uuid[] := coalesce((select array_agg(distinct t) from unnest(p_teacher_ids) t), '{}');
begin
  if p_schedule is null
     or jsonb_typeof(p_schedule) <> 'array'
     or jsonb_array_length(p_schedule) > 14
     or exists (
       select 1 from jsonb_array_elements(p_schedule) s
        where jsonb_typeof(s) <> 'object'
           or coalesce(s ->> 'day', '') !~ '^[1-7]$'
           or coalesce(s ->> 'start', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
           or coalesce(s ->> 'end', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
           or (s ->> 'end') <= (s ->> 'start')
     )
     or coalesce(cardinality(p_subjects), 0) > 8
     or (select count(*) from public.profiles
          where id = any (v_teachers) and institute_id = v_inst and role = 'teacher' and is_active)
        <> cardinality(v_teachers) then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.batches (institute_id, name, subjects, schedule, capacity)
    values (v_inst, btrim(p_name), coalesce(p_subjects, '{}'), p_schedule, p_capacity)
    returning id into v_id;
  else
    select * into v_before from public.batches where id = p_id and institute_id = v_inst for update;
    if not found then
      raise exception 'not_found' using errcode = 'P0001';
    end if;
    if p_capacity is not null and (
      select count(*) from public.enrollments where batch_id = p_id and ended_on is null
    ) > p_capacity then
      raise exception 'capacity_below_enrolled' using errcode = 'P0001';
    end if;
    update public.batches
       set name = btrim(p_name), subjects = coalesce(p_subjects, '{}'), schedule = p_schedule, capacity = p_capacity
     where id = p_id;
    v_id := p_id;
  end if;

  delete from public.batch_teachers where batch_id = v_id and profile_id <> all (v_teachers);
  insert into public.batch_teachers (batch_id, profile_id, institute_id)
  select v_id, t, v_inst from unnest(v_teachers) t
  on conflict (batch_id, profile_id) do nothing;

  perform app.write_audit('batch.save', 'batch', v_id::text,
    case when v_before.id is null then null else to_jsonb(v_before) - 'created_at' - 'updated_at' end,
    jsonb_build_object('name', btrim(p_name), 'capacity', p_capacity, 'teacher_ids', to_jsonb(v_teachers)), null);
  return v_id;
exception
  when unique_violation then -- another batch already has this name
    raise exception 'name_taken' using errcode = 'P0001';
end;
$$;

-- Enrollments ------------------------------------------------------------------------------------

create or replace function public.enroll_student(p_student uuid, p_batch uuid, p_started_on date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inst uuid := app.require_manager();
  v_student public.students := app.lock_student(v_inst, p_student);
  v_id uuid;
begin
  if v_student.status <> 'active' then
    raise exception 'student_inactive' using errcode = 'P0001';
  end if;
  v_id := app.enroll_row(v_inst, p_student, p_batch, p_started_on);
  perform app.write_audit('enrollment.enroll', 'student', p_student::text, null,
    jsonb_build_object('batch_id', p_batch, 'started_on', p_started_on), null);
  return v_id;
end;
$$;

-- Closes the open enrollment in p_from_batch and opens one in p_to_batch, both on p_on.
create or replace function public.transfer_student(p_student uuid, p_from_batch uuid, p_to_batch uuid, p_on date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inst uuid := app.require_manager();
  v_open public.enrollments;
  v_id uuid;
begin
  if p_from_batch = p_to_batch then
    raise exception 'same_batch' using errcode = 'P0001';
  end if;
  perform app.lock_student(v_inst, p_student);

  select * into v_open from public.enrollments
   where student_id = p_student and batch_id = p_from_batch and ended_on is null
   for update;
  if not found then
    raise exception 'not_enrolled' using errcode = 'P0001';
  end if;
  if p_on is null or p_on < v_open.started_on then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  update public.enrollments set ended_on = p_on, end_reason = 'transfer' where id = v_open.id;
  v_id := app.enroll_row(v_inst, p_student, p_to_batch, p_on);

  perform app.write_audit('enrollment.transfer', 'student', p_student::text,
    jsonb_build_object('batch_id', p_from_batch), jsonb_build_object('batch_id', p_to_batch, 'on', p_on), null);
  return v_id;
end;
$$;

create or replace function public.end_enrollment(
  p_student uuid,
  p_batch uuid,
  p_on date,
  p_reason app.enrollment_end_reason
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inst uuid := app.require_manager();
  v_open public.enrollments;
begin
  if p_reason is null or p_reason = 'transfer' then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  perform app.lock_student(v_inst, p_student);

  select * into v_open from public.enrollments
   where student_id = p_student and batch_id = p_batch and ended_on is null
   for update;
  if not found then
    raise exception 'not_enrolled' using errcode = 'P0001';
  end if;
  if p_on is null or p_on < v_open.started_on then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  update public.enrollments set ended_on = p_on, end_reason = p_reason where id = v_open.id;

  perform app.write_audit('enrollment.end', 'student', p_student::text,
    jsonb_build_object('batch_id', p_batch), jsonb_build_object('ended_on', p_on, 'reason', p_reason), null);
end;
$$;

revoke execute on function public.create_student(text, date, app.gender, text, text, date, jsonb, uuid) from public, anon;
revoke execute on function public.update_student(uuid, text, date, app.gender, text, text, date) from public, anon;
revoke execute on function public.set_student_status(uuid, app.student_status, text) from public, anon;
revoke execute on function public.link_guardian(uuid, text, text, text, app.guardian_relation, boolean) from public, anon;
revoke execute on function public.unlink_guardian(uuid, uuid) from public, anon;
revoke execute on function public.save_batch(uuid, text, text[], jsonb, integer, uuid[]) from public, anon;
revoke execute on function public.enroll_student(uuid, uuid, date) from public, anon;
revoke execute on function public.transfer_student(uuid, uuid, uuid, date) from public, anon;
revoke execute on function public.end_enrollment(uuid, uuid, date, app.enrollment_end_reason) from public, anon;

grant execute on function public.create_student(text, date, app.gender, text, text, date, jsonb, uuid) to authenticated;
grant execute on function public.update_student(uuid, text, date, app.gender, text, text, date) to authenticated;
grant execute on function public.set_student_status(uuid, app.student_status, text) to authenticated;
grant execute on function public.link_guardian(uuid, text, text, text, app.guardian_relation, boolean) to authenticated;
grant execute on function public.unlink_guardian(uuid, uuid) to authenticated;
grant execute on function public.save_batch(uuid, text, text[], jsonb, integer, uuid[]) to authenticated;
grant execute on function public.enroll_student(uuid, uuid, date) to authenticated;
grant execute on function public.transfer_student(uuid, uuid, uuid, date) to authenticated;
grant execute on function public.end_enrollment(uuid, uuid, date, app.enrollment_end_reason) to authenticated;
