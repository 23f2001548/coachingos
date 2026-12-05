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
