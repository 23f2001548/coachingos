-- Fails the build if any public table lacks RLS, or a tenant table has no policy (roadmap §3).
begin;
\ir _helpers.psql
select plan(2);

select is(
  (select array_agg(c.relname::text order by c.relname)
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  null,
  'every public table has RLS enabled');

select is(
  (select array_agg(distinct t.table_name::text)
     from information_schema.columns t
    where t.table_schema = 'public'
      and t.column_name = 'institute_id'
      and t.table_name not in ('institute_counters')
      and not exists (select 1 from pg_policies p
                       where p.schemaname = 'public' and p.tablename = t.table_name)),
  null,
  'every tenant table has at least one policy');

select * from finish();
rollback;
