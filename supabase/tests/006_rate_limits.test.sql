begin;
\ir _helpers.psql
select plan(6);

select is(consume_rate_limit(repeat('a', 64), 2, 300), true, 'first attempt allowed');
select is(consume_rate_limit(repeat('a', 64), 2, 300), true, 'second attempt allowed');
select is(consume_rate_limit(repeat('a', 64), 2, 300), false, 'third attempt over the limit');
select is(consume_rate_limit(repeat('b', 64), 2, 300), true, 'other keys are independent');

update auth_rate_limits set window_start = now() - interval '301 seconds' where key = repeat('a', 64);
select is(consume_rate_limit(repeat('a', 64), 2, 300), true, 'expired window resets the count');

select tests.create_institute('alpha');
select tests.create_user('owner@alpha.test', 'alpha', 'owner');
select tests.authenticate_as('owner@alpha.test');
select throws_ok($$select consume_rate_limit(repeat('c', 64), 2, 300)$$, '42501', null, 'signed-in users cannot call it');

select * from finish();
rollback;
