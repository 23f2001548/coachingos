-- M1 Task 7: public tenant lookup for the subdomain layout (login page branding, 404, suspended).
-- Exposes only these five columns, to anyone, for one slug at a time.

create or replace function public.get_public_tenant(p_slug text)
returns table (id uuid, slug text, name text, logo_key text, status app.institute_status)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.slug, i.name, i.logo_key, i.status
  from public.institutes i
  where i.slug = lower(p_slug)
  limit 1
$$;

revoke execute on function public.get_public_tenant(text) from public;
grant execute on function public.get_public_tenant(text) to anon, authenticated;
