-- M2 Task 5: student and guardian RPCs (roll numbers, guardian dedup, status, audit).
begin;
\ir _helpers.psql
select plan(18);

select tests.create_institute('alpha');
select tests.create_institute('beta');
select tests.create_user('owner@alpha.test', 'alpha', 'owner');
select tests.create_user('teacher@alpha.test', 'alpha', 'teacher');
select tests.create_student('beta', 'Riya Kapoor', '+919812300101') as beta_student \gset
select tests.create_batch('alpha', 'JEE Physics 2027', 30, null) as jee \gset
insert into public.institute_counters (institute_id, kind, next_value) values (tests.institute_id('alpha'), 'roll:2026', 13);

select tests.authenticate_as('owner@alpha.test');
select id as s1, roll_number as s1_roll from public.create_student(
  'Ishaan Verma', null, null, null, null, '2026-06-01',
  '[{"full_name":"Pooja Verma","phone":"+919812300050","relation":"mother","is_primary":true}]', :'jee') \gset
select is(:'s1_roll', '2026-0013', 'first roll number continues the yearly counter');
select is((select count(*) from public.enrollments where student_id = :'s1' and ended_on is null), 1::bigint,
  'optional first batch enrolled on creation');

select roll_number as s2_roll from public.create_student(
  'Kiara Verma', null, 'female', null, null, '2026-06-01',
  '[{"full_name":"Pooja Verma","phone":"+919812300050","relation":"mother","is_primary":true}]') \gset
select is(:'s2_roll', '2026-0014', 'second roll number is the next one');
select is((select count(*) from public.guardians where phone = '+919812300050'), 1::bigint,
  'sibling reuses the existing guardian (same phone)');
select is((select count(*) from public.student_guardians sg join public.guardians g on g.id = sg.guardian_id
            where g.phone = '+919812300050'), 2::bigint, 'one guardian linked to both siblings');

reset role;
update public.institute_counters set next_value = 10000 where kind = 'roll:2026';
select tests.authenticate_as('owner@alpha.test');
select roll_number as s3_roll from public.create_student(
  'Nikhil Rao', null, null, null, null, '2026-06-01',
  '[{"full_name":"Asha Rao","phone":"+919812300060","relation":"mother","is_primary":true}]') \gset
select is(:'s3_roll', '2026-10000', 'roll number past 9999 is not truncated');

select throws_ok(
  $$select * from public.create_student('No Guardian', null, null, null, null, '2026-06-01', '[]')$$,
  '22023', 'invalid_input', 'a student needs at least one guardian');
select throws_ok(
  $$select * from public.create_student('Two Primaries', null, null, null, null, '2026-06-01',
    '[{"full_name":"A One","phone":"+919812300070","relation":"mother","is_primary":true},
      {"full_name":"B Two","phone":"+919812300071","relation":"father","is_primary":true}]')$$,
  '22023', 'invalid_input', 'exactly one primary guardian');
select throws_ok(
  format('select public.update_student(%L, %L, null, null, null, null, %L)', :'beta_student', 'Hacked', '2026-06-01'),
  'P0001', 'not_found', 'another institute''s student is not found');
select throws_ok(
  format('select public.set_student_status(%L, %L, %L)', :'s1', 'inactive', ' '),
  '22023', 'reason_required', 'status change needs a reason');

select public.set_student_status(:'s1', 'inactive', 'Moved to another city');
select is((select count(*) from public.enrollments where student_id = :'s1' and ended_on is null), 0::bigint,
  'deactivation closes open enrollments');
select is((select end_reason::text from public.enrollments where student_id = :'s1'), 'left',
  'closed with reason left');

select throws_ok(
  format('select public.unlink_guardian(%L, (select guardian_id from public.student_guardians where student_id = %L))', :'s1', :'s1'),
  'P0001', 'last_guardian', 'cannot remove the only guardian');

select throws_ok(
  format('select public.link_guardian(%L, %L, %L, null, %L, false)', :'s1', 'Pooja Verma', '+919812300050', 'mother'),
  'P0001', 'guardian_already_linked', 'a guardian already linked to the student is refused');
select throws_ok(format('select public.enroll_student(%L, %L, current_date)', :'s1', :'jee'),
  'P0001', 'student_inactive', 'an inactive student cannot join a batch');

select public.link_guardian(:'s1', 'Vikram Verma', '+919812300051', null, 'father', true);
select is((select g.phone from public.student_guardians sg join public.guardians g on g.id = sg.guardian_id
            where sg.student_id = :'s1' and sg.is_primary), '+919812300051', 'new primary guardian replaces the old one');

select tests.authenticate_as('teacher@alpha.test');
select throws_ok(
  $$select * from public.create_student('By Teacher', null, null, null, null, '2026-06-01',
    '[{"full_name":"Some One","phone":"+919812300080","relation":"mother","is_primary":true}]')$$,
  '42501', 'forbidden', 'teachers cannot create students');

reset role;
select is((select count(*) from public.audit_logs where action = 'student.create'), 3::bigint,
  'every created student is audited');

select * from finish();
rollback;
