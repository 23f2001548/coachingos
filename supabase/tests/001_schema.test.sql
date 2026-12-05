begin;
\ir _helpers.psql
select plan(9);

select has_table('public', 'institutes');
select has_table('public', 'profiles');
select has_table('public', 'institute_settings');

select throws_ok($$insert into institutes (slug, name) values ('Alpha', 'X')$$, '23514', null, 'uppercase slug rejected');
select throws_ok($$insert into institutes (slug, name) values ('admin', 'X')$$, '23514', null, 'reserved slug rejected');
select throws_ok($$insert into institutes (slug, name) values ('a', 'X')$$, '23514', null, 'too-short slug rejected');
select lives_ok($$insert into institutes (slug, name) values ('abc-coaching', 'X')$$, 'valid slug accepted');

select is(
  (select count(*) from institute_settings s join institutes i on i.id = s.institute_id where i.slug = 'abc-coaching'),
  1::bigint,
  'settings row auto-created');

select throws_ok(
  $$insert into profiles (id, institute_id, role, full_name) values (gen_random_uuid(), null, 'teacher', 'X')$$,
  '23514', null, 'non-platform role requires institute');

select * from finish();
rollback;
