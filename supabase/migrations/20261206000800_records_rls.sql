-- M2 Task 4: who may read students, guardians, batches and enrollments (roadmap M2, PRD §4).
--   owner / admin / accountant  → every record of their institute
--   teacher                     → batches they teach, and students currently enrolled in them
--   student                     → their own record and their batches
--   guardian                    → their linked children and those children's batches
-- Writes stay closed here: they go through the RPCs in 20261206000900.

create or replace function app.teaches_batch(p_batch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.has_role('teacher')
     and exists (
       select 1 from public.batch_teachers bt
       where bt.batch_id = p_batch and bt.profile_id = auth.uid()
     )
$$;

create or replace function app.can_view_student(p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.students s
    where s.id = p_student
      and s.institute_id = app.current_institute_id()
      and (
        app.has_role('owner', 'admin', 'accountant')
        or (
          app.has_role('teacher')
          and exists (
            select 1
            from public.enrollments e
            join public.batch_teachers bt on bt.batch_id = e.batch_id
            where e.student_id = s.id and e.ended_on is null and bt.profile_id = auth.uid()
          )
        )
        or (app.has_role('student') and s.profile_id = auth.uid())
        or (
          app.has_role('guardian')
          and exists (
            select 1
            from public.student_guardians sg
            join public.guardians g on g.id = sg.guardian_id
            where sg.student_id = s.id and g.profile_id = auth.uid()
          )
        )
      )
  )
$$;

grant execute on function app.teaches_batch(uuid) to authenticated;
grant execute on function app.can_view_student(uuid) to authenticated;

-- students -----------------------------------------------------------------
create policy students_select on public.students
  for select to authenticated
  using (
    institute_id = (select app.current_institute_id())
    and ((select app.has_role('owner', 'admin', 'accountant')) or app.can_view_student(id))
  );

-- guardians and links ------------------------------------------------------
create policy student_guardians_select on public.student_guardians
  for select to authenticated
  using (
    institute_id = (select app.current_institute_id())
    and ((select app.has_role('owner', 'admin', 'accountant')) or app.can_view_student(student_id))
  );

create policy guardians_select on public.guardians
  for select to authenticated
  using (
    institute_id = (select app.current_institute_id())
    and (
      (select app.has_role('owner', 'admin', 'accountant'))
      or profile_id = (select auth.uid())
      or exists (
        select 1 from public.student_guardians sg
        where sg.guardian_id = guardians.id and app.can_view_student(sg.student_id)
      )
    )
  );

-- batches ------------------------------------------------------------------
create policy batches_select on public.batches
  for select to authenticated
  using (
    institute_id = (select app.current_institute_id())
    and (
      (select app.has_role('owner', 'admin', 'accountant'))
      or app.teaches_batch(id)
      or (
        (select app.has_role('student', 'guardian'))
        and exists (
          select 1 from public.enrollments e
          where e.batch_id = batches.id and e.ended_on is null and app.can_view_student(e.student_id)
        )
      )
    )
  );

create policy batch_teachers_select on public.batch_teachers
  for select to authenticated
  using (
    institute_id = (select app.current_institute_id())
    and exists (select 1 from public.batches b where b.id = batch_teachers.batch_id)
  );

-- enrollments --------------------------------------------------------------
create policy enrollments_select on public.enrollments
  for select to authenticated
  using (
    institute_id = (select app.current_institute_id())
    and ((select app.has_role('owner', 'admin', 'accountant')) or app.can_view_student(student_id))
  );

-- profiles: teachers no longer read student and guardian profiles (M1 ledger follow-up) -----------
drop policy profiles_select_institute_staff on public.profiles;

create policy profiles_select_institute_managers on public.profiles
  for select to authenticated
  using (
    institute_id = (select app.current_institute_id())
    and (select app.has_role('owner', 'admin', 'accountant'))
  );

create policy profiles_select_institute_teachers on public.profiles
  for select to authenticated
  using (
    institute_id = (select app.current_institute_id())
    and (select app.has_role('teacher'))
    and app.is_staff_role(role)
  );
