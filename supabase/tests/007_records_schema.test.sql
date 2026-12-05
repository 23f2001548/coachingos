-- M2 Task 3: core records schema and its constraints.
begin;
\ir _helpers.psql
select plan(18);

select has_table('public', 'students');
select has_table('public', 'guardians');
select has_table('public', 'student_guardians');
select has_table('public', 'batches');
select has_table('public', 'batch_teachers');
select has_table('public', 'enrollments');
select has_column('public', 'students', 'roll_number', 'students.roll_number');
select has_column('public', 'students', 'profile_id', 'students.profile_id');
select has_column('public', 'batches', 'fee_plan_id', 'batches.fee_plan_id (FK in M3)');
select has_index('public', 'students', 'students_full_name_trgm_idx', 'trigram index on student names');
select has_index('public', 'enrollments', 'enrollments_one_open_idx', 'one open enrollment per student and batch');

select tests.create_institute('alpha');
insert into public.students (id, institute_id, roll_number, full_name, admission_date)
values ('00000000-0000-4000-8000-000000000101', tests.institute_id('alpha'), '2026-0001', 'Aarav Sharma', '2026-06-01');
insert into public.batches (id, institute_id, name, capacity)
values ('00000000-0000-4000-8000-000000000201', tests.institute_id('alpha'), 'JEE Physics 2027', 30);
insert into public.guardians (id, institute_id, full_name, phone)
values ('00000000-0000-4000-8000-000000000301', tests.institute_id('alpha'), 'Neha Sharma', '+919876543210'),
       ('00000000-0000-4000-8000-000000000302', tests.institute_id('alpha'), 'Rakesh Sharma', '+919876543211');
insert into public.student_guardians (student_id, guardian_id, institute_id, relation, is_primary)
values ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000301', tests.institute_id('alpha'), 'mother', true);
insert into public.enrollments (institute_id, student_id, batch_id, started_on)
values (tests.institute_id('alpha'), '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000201', '2026-06-01');

select throws_ok(
  $$insert into public.enrollments (institute_id, student_id, batch_id, started_on)
    values (tests.institute_id('alpha'), '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000201', '2026-07-01')$$,
  '23505', null, 'second open enrollment in the same batch rejected');
select throws_ok(
  $$insert into public.enrollments (institute_id, student_id, batch_id, started_on, ended_on)
    values (tests.institute_id('alpha'), '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000201', '2026-01-01', '2026-02-01')$$,
  '23514', null, 'ended enrollment needs an end reason');
select throws_ok(
  $$insert into public.students (institute_id, roll_number, full_name, admission_date)
    values (tests.institute_id('alpha'), '2026-0001', 'Diya Patel', '2026-06-01')$$,
  '23505', null, 'duplicate roll number rejected');
select throws_ok(
  $$insert into public.student_guardians (student_id, guardian_id, institute_id, relation, is_primary)
    values ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000302', tests.institute_id('alpha'), 'father', true)$$,
  '23505', null, 'second primary guardian rejected');
select throws_ok(
  $$insert into public.guardians (institute_id, full_name, phone) values (tests.institute_id('alpha'), 'Other Name', '+919876543210')$$,
  '23505', null, 'guardian phone unique per institute');
select lives_ok(
  $$insert into public.institute_counters (institute_id, kind) values (tests.institute_id('alpha'), 'roll:2026')$$,
  'yearly roll counter kind accepted');
select throws_ok(
  $$insert into public.batches (institute_id, name, capacity) values (tests.institute_id('alpha'), 'Empty', 0)$$,
  '23514', null, 'capacity must be at least 1');

select * from finish();
rollback;
