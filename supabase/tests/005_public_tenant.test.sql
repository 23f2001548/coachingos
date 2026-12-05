begin;
\ir _helpers.psql
select plan(4);

select tests.create_institute('alpha');

reset role;
select tests.authenticate_anon();
select is((select count(*) from get_public_tenant('alpha')), 1::bigint, 'anon finds an existing tenant');
select is((select slug from get_public_tenant('ALPHA')), 'alpha', 'lookup is case-insensitive');
select is((select count(*) from get_public_tenant('nope')), 0::bigint, 'unknown slug returns no row');

reset role;
select is(
  pg_get_function_result('public.get_public_tenant(text)'::regprocedure),
  'TABLE(id uuid, slug text, name text, logo_key text, status app.institute_status)',
  'exposes exactly five columns');

select * from finish();
rollback;
