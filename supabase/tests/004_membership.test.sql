-- Review Focus 5: the last active owner can never be demoted or deactivated.
begin;
\ir _helpers.psql
select plan(14);

select tests.create_institute('alpha');
select tests.create_institute('beta');
select tests.create_user('owner@alpha.test', 'alpha', 'owner');
select tests.create_user('admin@alpha.test', 'alpha', 'admin');
select tests.create_user('teacher@alpha.test', 'alpha', 'teacher');
select tests.create_user('student@alpha.test', 'alpha', 'student');
select tests.create_user('owner@beta.test', 'beta', 'owner');

-- Happy path + audit
select tests.authenticate_as('admin@alpha.test');
select lives_ok($$select change_member_role(tests.profile_id('teacher@alpha.test'), 'accountant', 'moved to fees')$$, 'admin changes teacher to accountant');
reset role;
select is((select role::text from profiles where email = 'teacher@alpha.test'), 'accountant', 'role updated');
select is((select after ->> 'role' from audit_logs where action = 'member.role_changed'), 'accountant', 'role change audited');
select is((select reason from audit_logs where action = 'member.role_changed'), 'moved to fees', 'reason recorded');

-- Error contract
select tests.authenticate_as('teacher@alpha.test');
select throws_ok($$select change_member_role(tests.profile_id('admin@alpha.test'), 'teacher', 'x')$$, '42501', 'forbidden', 'non-admin caller forbidden');

select tests.authenticate_as('admin@alpha.test');
select throws_ok($$select change_member_role(tests.profile_id('teacher@alpha.test'), 'student', 'x')$$, '22023', 'invalid_role', 'non-staff new role rejected');
select throws_ok($$select change_member_role(tests.profile_id('student@alpha.test'), 'teacher', 'x')$$, '22023', 'invalid_role', 'non-staff target rejected');
select throws_ok($$select change_member_role(tests.profile_id('teacher@alpha.test'), 'owner', 'x')$$, '42501', 'forbidden', 'admin cannot grant owner');
select throws_ok($$select change_member_role(tests.profile_id('owner@alpha.test'), 'admin', 'x')$$, '42501', 'forbidden', 'admin cannot demote owner');
select throws_ok($$select change_member_role(tests.profile_id('teacher@alpha.test'), 'admin', '  ')$$, '22023', 'reason_required', 'blank reason rejected');

-- Last owner
select tests.authenticate_as('owner@alpha.test');
select throws_ok($$select change_member_role(tests.profile_id('owner@alpha.test'), 'admin', 'x')$$, 'P0001', 'last_owner', 'last owner cannot be demoted');
select throws_ok($$select set_member_active(tests.profile_id('owner@alpha.test'), false, 'x')$$, 'P0001', 'last_owner', 'last owner cannot be deactivated');
select lives_ok($$select change_member_role(tests.profile_id('admin@alpha.test'), 'owner', 'co-owner')$$, 'owner can grant owner');

-- Cross-tenant
select tests.authenticate_as('owner@beta.test');
select throws_ok($$select set_member_active(tests.profile_id('teacher@alpha.test'), false, 'x')$$, '42501', 'forbidden', 'other institute forbidden');

select * from finish();
rollback;
