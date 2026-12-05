-- LOCAL DEVELOPMENT SEED ONLY (applied by `supabase db reset`). Never run against production.
-- Institutes: alpha ("Alpha Academy"), beta ("Beta Classes").
-- Users: {role}@{slug}.test for every role, plus root@platform.test (platform owner).
-- All seeded users share the local test password: password123
-- Alpha teacher also has phone +91 99999 00001 (OTP 123456 via supabase/config.jsonc test_otp).

create or replace function pg_temp.seed_user(
  p_email text, p_phone text, p_institute uuid, p_role app.user_role, p_name text
) returns uuid language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into auth.users (
    id, instance_id, aud, role, email, phone, encrypted_password,
    email_confirmed_at, phone_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    created_at, updated_at
  ) values (
    v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    p_email, nullif(ltrim(coalesce(p_phone, ''), '+'), ''),
    extensions.crypt('password123', extensions.gen_salt('bf')),
    now(), case when p_phone is null then null else now() end,
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
    '', '', '', '', now(), now()
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
          jsonb_build_object('sub', v_id::text, 'email', p_email, 'email_verified', true),
          'email', now(), now(), now());

  if p_phone is not null then
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text,
            jsonb_build_object('sub', v_id::text, 'phone', ltrim(p_phone, '+'), 'phone_verified', true),
            'phone', now(), now(), now());
  end if;

  insert into public.profiles (id, institute_id, role, full_name, email, phone)
  values (v_id, p_institute, p_role, p_name, p_email, p_phone);
  return v_id;
end;
$$;

do $$
declare
  v_institute uuid;
  v_slug text;
  v_name text;
  v_role app.user_role;
begin
  insert into public.plans (name, student_limit, staff_limit, messaging_quota)
  values ('Pilot', 500, 25, 1000);

  foreach v_slug in array array['alpha', 'beta'] loop
    v_name := case v_slug when 'alpha' then 'Alpha Academy' else 'Beta Classes' end;
    insert into public.institutes (slug, name, plan_id)
    values (v_slug, v_name, (select id from public.plans where name = 'Pilot'))
    returning id into v_institute;

    foreach v_role in array array['owner', 'admin', 'accountant', 'teacher', 'student', 'guardian']::app.user_role[] loop
      perform pg_temp.seed_user(
        v_role || '@' || v_slug || '.test',
        case when v_slug = 'alpha' and v_role = 'teacher' then '+919999900001' end,
        v_institute,
        v_role,
        initcap(v_slug) || ' ' || initcap(v_role::text)
      );
    end loop;
  end loop;

  perform pg_temp.seed_user('root@platform.test', null, null, 'platform_owner', 'Platform Owner');
end;
$$;

-- M2 core records. Same rows as src/lib/demo/records-seed.ts (ids match), so demo mode and a seeded
-- database show identical data. Alpha: 3 batches (NEET is full at 2/2), 12 students; students 0007 and
-- 0008 are siblings sharing guardian Suresh Nair (linked to guardian@alpha.test).
do $$
declare
  v_alpha uuid := (select id from public.institutes where slug = 'alpha');
  v_beta uuid := (select id from public.institutes where slug = 'beta');
  v_teacher uuid := (select id from public.profiles where email = 'teacher@alpha.test');
begin
  insert into public.batches (id, institute_id, name, subjects, schedule, capacity) values
    ('00000000-0000-4000-8000-00000000b001', v_alpha, 'JEE Physics 2027', '{Physics}',
     '[{"day":1,"start":"16:00","end":"17:30"},{"day":3,"start":"16:00","end":"17:30"},{"day":5,"start":"16:00","end":"17:30"}]', 30),
    ('00000000-0000-4000-8000-00000000b002', v_alpha, 'NEET Biology 2027', '{Biology}',
     '[{"day":2,"start":"07:00","end":"08:30"},{"day":4,"start":"07:00","end":"08:30"}]', 2),
    ('00000000-0000-4000-8000-00000000b003', v_alpha, 'Class 10 Maths', '{Mathematics}',
     '[{"day":6,"start":"10:00","end":"12:00"}]', null),
    ('00000000-0000-4000-8000-00000000b101', v_beta, 'Foundation Batch', '{Physics,Chemistry}',
     '[{"day":1,"start":"17:00","end":"18:30"}]', 40);

  insert into public.batch_teachers (batch_id, profile_id, institute_id)
  values ('00000000-0000-4000-8000-00000000b001', v_teacher, v_alpha);

  insert into public.students (id, institute_id, roll_number, full_name, gender, date_of_birth, admission_date, status) values
    ('00000000-0000-4000-8000-00000000a001', v_alpha, '2026-0001', 'Aarav Sharma', 'male', '2010-04-12', '2026-06-01', 'active'),
    ('00000000-0000-4000-8000-00000000a002', v_alpha, '2026-0002', 'Diya Patel', 'female', '2010-08-23', '2026-06-01', 'active'),
    ('00000000-0000-4000-8000-00000000a003', v_alpha, '2026-0003', 'Kabir Singh', 'male', '2011-01-05', '2026-06-01', 'active'),
    ('00000000-0000-4000-8000-00000000a004', v_alpha, '2026-0004', 'Ananya Iyer', 'female', '2010-11-30', '2026-06-01', 'active'),
    ('00000000-0000-4000-8000-00000000a005', v_alpha, '2026-0005', 'Vihaan Reddy', 'male', '2010-06-17', '2026-06-01', 'active'),
    ('00000000-0000-4000-8000-00000000a006', v_alpha, '2026-0006', 'Ishita Gupta', 'female', '2011-03-09', '2026-06-01', 'active'),
    ('00000000-0000-4000-8000-00000000a007', v_alpha, '2026-0007', 'Arjun Nair', 'male', '2010-09-14', '2026-06-01', 'active'),
    ('00000000-0000-4000-8000-00000000a008', v_alpha, '2026-0008', 'Meera Nair', 'female', '2012-02-20', '2026-06-01', 'active'),
    ('00000000-0000-4000-8000-00000000a009', v_alpha, '2026-0009', 'Rohan Das', 'male', '2010-12-01', '2026-06-01', 'active'),
    ('00000000-0000-4000-8000-00000000a010', v_alpha, '2026-0010', 'Saanvi Joshi', 'female', '2011-05-27', '2026-06-01', 'active'),
    ('00000000-0000-4000-8000-00000000a011', v_alpha, '2026-0011', 'Aditya Kumar', 'male', '2010-07-03', '2026-06-01', 'inactive'),
    ('00000000-0000-4000-8000-00000000a012', v_alpha, '2026-0012', 'Tanvi Mehta', 'female', '2011-10-19', '2026-06-01', 'active'),
    ('00000000-0000-4000-8000-00000000a101', v_beta, '2026-0001', 'Riya Kapoor', 'female', '2010-02-11', '2026-06-01', 'active'),
    ('00000000-0000-4000-8000-00000000a102', v_beta, '2026-0002', 'Dev Malhotra', 'male', '2010-10-08', '2026-06-01', 'active');

  update public.students set profile_id = (select id from public.profiles where email = 'student@alpha.test')
  where id = '00000000-0000-4000-8000-00000000a001';

  insert into public.guardians (id, institute_id, full_name, phone) values
    ('00000000-0000-4000-8000-00000000c001', v_alpha, 'Neha Sharma', '+919812300001'),
    ('00000000-0000-4000-8000-00000000c002', v_alpha, 'Rakesh Patel', '+919812300002'),
    ('00000000-0000-4000-8000-00000000c003', v_alpha, 'Harpreet Kaur', '+919812300003'),
    ('00000000-0000-4000-8000-00000000c004', v_alpha, 'Lakshmi Iyer', '+919812300004'),
    ('00000000-0000-4000-8000-00000000c005', v_alpha, 'Srinivas Reddy', '+919812300005'),
    ('00000000-0000-4000-8000-00000000c006', v_alpha, 'Sunita Gupta', '+919812300006'),
    ('00000000-0000-4000-8000-00000000c007', v_alpha, 'Suresh Nair', '+919812300007'),
    ('00000000-0000-4000-8000-00000000c009', v_alpha, 'Mitali Das', '+919812300009'),
    ('00000000-0000-4000-8000-00000000c010', v_alpha, 'Prakash Joshi', '+919812300010'),
    ('00000000-0000-4000-8000-00000000c011', v_alpha, 'Rekha Kumari', '+919812300011'),
    ('00000000-0000-4000-8000-00000000c012', v_alpha, 'Kavita Mehta', '+919812300012'),
    ('00000000-0000-4000-8000-00000000c101', v_beta, 'Anil Kapoor', '+919812300101'),
    ('00000000-0000-4000-8000-00000000c102', v_beta, 'Pooja Malhotra', '+919812300102');

  update public.guardians set profile_id = (select id from public.profiles where email = 'guardian@alpha.test')
  where id = '00000000-0000-4000-8000-00000000c007';

  insert into public.student_guardians (student_id, guardian_id, institute_id, relation, is_primary) values
    ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000c001', v_alpha, 'mother', true),
    ('00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-00000000c002', v_alpha, 'father', true),
    ('00000000-0000-4000-8000-00000000a003', '00000000-0000-4000-8000-00000000c003', v_alpha, 'mother', true),
    ('00000000-0000-4000-8000-00000000a004', '00000000-0000-4000-8000-00000000c004', v_alpha, 'mother', true),
    ('00000000-0000-4000-8000-00000000a005', '00000000-0000-4000-8000-00000000c005', v_alpha, 'father', true),
    ('00000000-0000-4000-8000-00000000a006', '00000000-0000-4000-8000-00000000c006', v_alpha, 'mother', true),
    ('00000000-0000-4000-8000-00000000a007', '00000000-0000-4000-8000-00000000c007', v_alpha, 'father', true),
    ('00000000-0000-4000-8000-00000000a008', '00000000-0000-4000-8000-00000000c007', v_alpha, 'father', true),
    ('00000000-0000-4000-8000-00000000a009', '00000000-0000-4000-8000-00000000c009', v_alpha, 'mother', true),
    ('00000000-0000-4000-8000-00000000a010', '00000000-0000-4000-8000-00000000c010', v_alpha, 'father', true),
    ('00000000-0000-4000-8000-00000000a011', '00000000-0000-4000-8000-00000000c011', v_alpha, 'mother', true),
    ('00000000-0000-4000-8000-00000000a012', '00000000-0000-4000-8000-00000000c012', v_alpha, 'mother', true),
    ('00000000-0000-4000-8000-00000000a101', '00000000-0000-4000-8000-00000000c101', v_beta, 'father', true),
    ('00000000-0000-4000-8000-00000000a102', '00000000-0000-4000-8000-00000000c102', v_beta, 'mother', true);

  insert into public.enrollments (institute_id, student_id, batch_id, started_on, ended_on, end_reason) values
    (v_alpha, '00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000b001', '2026-06-01', null, null),
    (v_alpha, '00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-00000000b001', '2026-06-01', null, null),
    (v_alpha, '00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-00000000b003', '2026-06-01', null, null),
    (v_alpha, '00000000-0000-4000-8000-00000000a003', '00000000-0000-4000-8000-00000000b001', '2026-06-01', null, null),
    (v_alpha, '00000000-0000-4000-8000-00000000a004', '00000000-0000-4000-8000-00000000b002', '2026-06-01', null, null),
    (v_alpha, '00000000-0000-4000-8000-00000000a005', '00000000-0000-4000-8000-00000000b002', '2026-06-01', null, null),
    (v_alpha, '00000000-0000-4000-8000-00000000a006', '00000000-0000-4000-8000-00000000b003', '2026-06-01', null, null),
    (v_alpha, '00000000-0000-4000-8000-00000000a007', '00000000-0000-4000-8000-00000000b001', '2026-06-01', null, null),
    (v_alpha, '00000000-0000-4000-8000-00000000a008', '00000000-0000-4000-8000-00000000b003', '2026-06-01', null, null),
    (v_alpha, '00000000-0000-4000-8000-00000000a009', '00000000-0000-4000-8000-00000000b001', '2026-06-01', null, null),
    (v_alpha, '00000000-0000-4000-8000-00000000a010', '00000000-0000-4000-8000-00000000b003', '2026-06-01', null, null),
    (v_alpha, '00000000-0000-4000-8000-00000000a011', '00000000-0000-4000-8000-00000000b001', '2026-06-01', '2026-10-31', 'left'),
    (v_alpha, '00000000-0000-4000-8000-00000000a012', '00000000-0000-4000-8000-00000000b003', '2026-06-01', null, null),
    (v_beta, '00000000-0000-4000-8000-00000000a101', '00000000-0000-4000-8000-00000000b101', '2026-06-01', null, null),
    (v_beta, '00000000-0000-4000-8000-00000000a102', '00000000-0000-4000-8000-00000000b101', '2026-06-01', null, null);

  insert into public.institute_counters (institute_id, kind, next_value) values
    (v_alpha, 'roll:2026', 13),
    (v_beta, 'roll:2026', 3);
end;
$$;
