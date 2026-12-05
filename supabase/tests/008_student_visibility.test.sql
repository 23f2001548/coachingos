-- M2 Task 4 / Review Focus 1: who sees which students, guardians, batches and profiles.
begin;
\ir _helpers.psql
select plan(16);

select tests.create_institute('alpha');
select tests.create_institute('beta');
select tests.create_user('owner@alpha.test', 'alpha', 'owner');
select tests.create_user('accountant@alpha.test', 'alpha', 'accountant');
select tests.create_user('teacher@alpha.test', 'alpha', 'teacher');
select tests.create_user('student@alpha.test', 'alpha', 'student');
select tests.create_user('guardian@alpha.test', 'alpha', 'guardian');
select tests.create_user('owner@beta.test', 'beta', 'owner');

select tests.create_batch('alpha', 'JEE Physics 2027', 30, 'teacher@alpha.test') as jee \gset
select tests.create_batch('alpha', 'NEET Biology 2027', 2, null) as neet \gset
select tests.create_student('alpha', 'Aarav Sharma', '+919812300001') as s1 \gset
select tests.create_student('alpha', 'Arjun Nair', '+919812300007') as s2 \gset
select tests.create_student('alpha', 'Meera Nair', '+919812300007') as s3 \gset
select tests.create_student('alpha', 'Ananya Iyer', '+919812300004') as s4 \gset
select tests.create_student('beta', 'Riya Kapoor', '+919812300101') as b1 \gset
select tests.enroll(:'s1', :'jee');
select tests.enroll(:'s2', :'jee') as s2_jee \gset
select tests.enroll(:'s3', :'neet');
select tests.enroll(:'s4', :'neet');
update public.students set profile_id = tests.profile_id('student@alpha.test') where id = :'s1';
update public.guardians set profile_id = tests.profile_id('guardian@alpha.test') where phone = '+919812300007';

select tests.authenticate_as('owner@alpha.test');
select is((select count(*) from public.students), 4::bigint, 'owner sees every alpha student');
select is((select count(*) from public.students where id = :'b1'), 0::bigint, 'owner sees no beta student');
select throws_ok(
  $$insert into public.students (institute_id, roll_number, full_name, admission_date)
    values (tests.institute_id('alpha'), 'X-1', 'Direct Insert', current_date)$$,
  '42501', null, 'direct insert refused; writes go through RPCs');

select tests.authenticate_as('accountant@alpha.test');
select is((select count(*) from public.students), 4::bigint, 'accountant sees every alpha student');
select is((select count(*) from public.profiles where role = 'student'), 1::bigint, 'accountant reads student profiles');

select tests.authenticate_as('teacher@alpha.test');
select set_eq('select id from public.students', array[:'s1', :'s2']::uuid[], 'teacher sees only students in their batch');
select is(app.can_view_student(:'s3'), false, 'teacher cannot view a student outside their batches');
select is((select count(*) from public.batches), 1::bigint, 'teacher sees only the batch they teach');
select is((select count(*) from public.profiles where role in ('student', 'guardian')), 0::bigint,
  'teacher reads no student or guardian profiles');
select is((select count(*) from public.profiles where role = 'owner'), 1::bigint, 'teacher still reads staff profiles');

reset role;
update public.enrollments set ended_on = current_date, end_reason = 'transfer' where id = :'s2_jee';
select tests.authenticate_as('teacher@alpha.test');
select set_eq('select id from public.students', array[:'s1']::uuid[], 'transferred-out student disappears for the teacher');

select tests.authenticate_as('student@alpha.test');
select set_eq('select id from public.students', array[:'s1']::uuid[], 'student sees only themself');
select is((select count(*) from public.batches), 1::bigint, 'student sees only their batch');

select tests.authenticate_as('guardian@alpha.test');
select set_eq('select id from public.students', array[:'s2', :'s3']::uuid[], 'guardian sees both linked children');
select is((select count(*) from public.guardians), 1::bigint, 'guardian sees only their own guardian row');

reset role;
update public.institutes set status = 'suspended' where slug = 'alpha';
select tests.authenticate_as('owner@alpha.test');
select is((select count(*) from public.students), 0::bigint, 'suspended institute sees no students');

select * from finish();
rollback;
