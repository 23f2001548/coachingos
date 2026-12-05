-- M1 Task 4: append-only audit log (PRD 7 Auditability).
-- Rows are written only by app.write_audit, called from other security-definer functions or the
-- service role. Nobody, including the table owner, can update or delete them.

create table public.audit_logs (
  id bigint generated always as identity primary key,
  institute_id uuid references public.institutes (id) on delete set null,
  actor_id uuid,
  action text not null check (length(action) between 1 and 100),
  entity_type text not null check (length(entity_type) between 1 and 100),
  entity_id text,
  before jsonb,
  after jsonb,
  reason text,
  created_at timestamptz not null default now()
);

create index audit_logs_institute_created_idx on public.audit_logs (institute_id, created_at desc);

alter table public.audit_logs enable row level security;

create policy audit_logs_select on public.audit_logs
  for select to authenticated
  using (
    (institute_id = (select app.current_institute_id()) and (select app.has_role('owner', 'admin')))
    or (select app.is_platform_owner())
  );

create or replace function app.prevent_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs is append-only' using errcode = 'P0001';
end;
$$;

create trigger audit_logs_no_update_delete
  before update or delete on public.audit_logs
  for each row execute function app.prevent_audit_mutation();

create trigger audit_logs_no_truncate
  before truncate on public.audit_logs
  for each statement execute function app.prevent_audit_mutation();

-- p_institute_id is honoured only for the platform owner or when there is no signed-in user
-- (service role, scripts); everyone else is pinned to their own institute.
create or replace function app.write_audit(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_before jsonb,
  p_after jsonb,
  p_reason text,
  p_institute_id uuid default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_institute uuid;
  v_id bigint;
begin
  if p_institute_id is not null and (auth.uid() is null or app.is_platform_owner()) then
    v_institute := p_institute_id;
  else
    v_institute := app.current_institute_id();
  end if;

  insert into public.audit_logs (institute_id, actor_id, action, entity_type, entity_id, before, after, reason)
  values (v_institute, auth.uid(), p_action, p_entity_type, p_entity_id, p_before, p_after, p_reason)
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function app.write_audit(text, text, text, jsonb, jsonb, text, uuid)
  from public, anon, authenticated;
