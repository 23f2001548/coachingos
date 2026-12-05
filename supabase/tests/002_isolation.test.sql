-- Review Focus 2 and 4: suspension, deactivation and profile-less users see nothing.
begin;
\ir _helpers.psql
select plan(11);

select tests.create_institute('alpha');
select tests.create_institute('beta');
select tests.create_user('owner@alpha.test', 'alpha', 'owner');
select tests.create_user('student@alpha.test', 'alpha', 'student');
select tests.create_user('owner@beta.test', 'beta', 'owner');
select tests.create_user('root@platform.test', null, 'platform_owner');
select tests.create_auth_user('ghost@alpha.test');

select tests.authenticate_as('owner@alpha.test');
select results_eq('select slug from institutes', $$values ('alpha'::text)$$, 'alpha owner sees only alpha');
select is((select count(*) from profiles), 2::bigint, 'alpha owner sees alpha profiles only');
update institutes set name = 'Hacked' where slug = 'beta';

select tests.authenticate_as('student@alpha.test');
select is((select count(*) from profiles), 1::bigint, 'student sees only self');

select tests.authenticate_as('ghost@alpha.test');
select is((select count(*) from institutes), 0::bigint, 'auth user without profile sees nothing');

reset role;
select tests.authenticate_anon();
select is((select count(*) from institutes), 0::bigint, 'anon sees nothing');

reset role;
select tests.authenticate_as('root@platform.test');
select is((select count(*) from institutes), 2::bigint, 'platform owner sees all');

reset role;
select is((select name from institutes where slug = 'beta'), 'beta', 'cross-tenant update had no effect');

update profiles set is_active = false where email = 'student@alpha.test';
select tests.authenticate_as('student@alpha.test');
select is((select count(*) from profiles), 0::bigint, 'deactivated profile sees nothing');

reset role;
update institutes set status = 'suspended' where slug = 'alpha';
select tests.authenticate_as('owner@alpha.test');
select is(app.current_institute_id(), null::uuid, 'suspended institute yields no tenant context');
select is((select count(*) from profiles), 0::bigint, 'suspended institute sees nothing');
select is((select count(*) from institute_settings), 0::bigint, 'suspended institute sees no settings');

select * from finish();
rollback;
