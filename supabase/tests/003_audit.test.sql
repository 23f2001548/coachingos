begin;
\ir _helpers.psql
select plan(6);

select tests.create_institute('alpha');
select tests.create_institute('beta');
select tests.create_user('owner@alpha.test', 'alpha', 'owner');
select tests.create_user('teacher@alpha.test', 'alpha', 'teacher');
select tests.create_user('owner@beta.test', 'beta', 'owner');

select tests.authenticate_as('owner@alpha.test');
select throws_ok($$insert into audit_logs (action, entity_type) values ('x', 'y')$$, '42501', null, 'direct insert forbidden');

reset role;
select app.write_audit('test.action', 'thing', '1', null, '{"a":1}', 'because', tests.institute_id('alpha'));
select throws_ok($$update audit_logs set action = 'z'$$, 'P0001', 'audit_logs is append-only', 'update blocked even for superuser');
select throws_ok($$delete from audit_logs$$, 'P0001', 'audit_logs is append-only', 'delete blocked');

select tests.authenticate_as('teacher@alpha.test');
select is((select count(*) from audit_logs), 0::bigint, 'teacher cannot read audit log');

select tests.authenticate_as('owner@alpha.test');
select is((select count(*) from audit_logs), 1::bigint, 'owner reads own institute audit log');

select tests.authenticate_as('owner@beta.test');
select is((select count(*) from audit_logs), 0::bigint, 'other institute sees none');

select * from finish();
rollback;
