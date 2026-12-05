-- M2 Task 5 / Review Focus 4: capacity, transfer history and batch rules.
begin;
\ir _helpers.psql
select plan(17);

select tests.create_institute('alpha');
select tests.create_institute('beta');
select tests.create_user('owner@alpha.test', 'alpha', 'owner');
select tests.create_user('teacher@alpha.test', 'alpha', 'teacher');
select tests.create_user('teacher@beta.test', 'beta', 'teacher');
select tests.create_batch('alpha', 'JEE Physics 2027', 30, 'teacher@alpha.test') as jee \gset
select tests.create_batch('alpha', 'NEET Biology 2027', 2, null) as neet \gset
select tests.create_batch('alpha', 'Class 10 Maths', null, null) as maths \gset
select tests.create_batch('beta', 'Foundation Batch', 40, null) as beta_batch \gset
select tests.create_student('alpha', 'Aarav Sharma', '+919812300001') as s1 \gset
select tests.create_student('alpha', 'Diya Patel', '+919812300002') as s2 \gset
select tests.create_student('alpha', 'Ananya Iyer', '+919812300004') as n1 \gset
select tests.create_student('alpha', 'Vihaan Reddy', '+919812300005') as n2 \gset
select tests.create_student('alpha', 'Ishita Gupta', '+919812300006') as x \gset
select tests.enroll(:'s1', :'jee');
select tests.enroll(:'s2', :'jee');
select tests.enroll(:'n1', :'neet');
select tests.enroll(:'n2', :'neet');

select tests.authenticate_as('owner@alpha.test');
select throws_ok(format('select public.enroll_student(%L, %L, current_date)', :'x', :'neet'),
  'P0001', 'batch_full', 'full batch refuses a new enrollment');
select throws_ok(format('select public.transfer_student(%L, %L, %L, current_date)', :'s1', :'jee', :'neet'),
  'P0001', 'batch_full', 'full batch refuses a transfer in');
select is((select count(*) from public.enrollments where student_id = :'s1' and batch_id = :'jee' and ended_on is null),
  1::bigint, 'failed transfer leaves the original enrollment open');

select public.set_student_status(:'n1', 'inactive', 'Moved to another city');
select lives_ok(format('select public.enroll_student(%L, %L, current_date)', :'x', :'neet'),
  'deactivating a student frees their seat');
select throws_ok(format('select public.enroll_student(%L, %L, current_date)', :'x', :'neet'),
  'P0001', 'already_enrolled', 'cannot enroll twice in the same batch');

select public.transfer_student(:'s1', :'jee', :'maths', current_date);
select is((select end_reason::text from public.enrollments where student_id = :'s1' and batch_id = :'jee'),
  'transfer', 'old enrollment closed as a transfer');
select is((select ended_on from public.enrollments where student_id = :'s1' and batch_id = :'jee'),
  current_date, 'old enrollment ends on the transfer date');
select is((select started_on from public.enrollments where student_id = :'s1' and batch_id = :'maths' and ended_on is null),
  current_date, 'new enrollment starts on the transfer date');

select throws_ok(format('select public.transfer_student(%L, %L, %L, current_date)', :'s1', :'maths', :'maths'),
  'P0001', 'same_batch', 'transfer to the same batch refused');
select throws_ok(format('select public.transfer_student(%L, %L, %L, current_date)', :'s2', :'maths', :'jee'),
  'P0001', 'not_enrolled', 'transfer from a batch the student is not in refused');
select throws_ok(format('select public.transfer_student(%L, %L, %L, current_date - 1)', :'s2', :'jee', :'maths'),
  '22023', 'invalid_input', 'transfer dated before the enrollment started refused');
select throws_ok(
  format('select public.save_batch(%L, %L, %L, %L, 1, %L)', :'neet', 'NEET Biology 2027', '{Biology}', '[]', '{}'),
  'P0001', 'capacity_below_enrolled', 'capacity cannot drop below current enrollments');
select throws_ok(
  format('select public.save_batch(null, %L, %L, %L, null, array[%L]::uuid[])', 'Chemistry', '{}', '[]', tests.profile_id('teacher@beta.test')),
  '22023', 'invalid_input', 'teacher from another institute refused');
select throws_ok(
  format('select public.save_batch(null, %L, %L, %L, null, %L)', 'jee physics 2027', '{}', '[]', '{}'),
  'P0001', 'name_taken', 'a second batch with the same name (any case) is refused');
select throws_ok(format('select public.end_enrollment(%L, %L, current_date, %L)', :'s2', :'jee', 'transfer'),
  '22023', 'invalid_input', 'end_enrollment cannot claim a transfer');
select throws_ok(format('select public.enroll_student(%L, %L, current_date)', :'s2', :'beta_batch'),
  'P0001', 'not_found', 'another institute''s batch is not found');

select tests.authenticate_as('teacher@alpha.test');
select throws_ok(format('select public.enroll_student(%L, %L, current_date)', :'s2', :'maths'),
  '42501', 'forbidden', 'teachers cannot enroll students');

select * from finish();
rollback;
