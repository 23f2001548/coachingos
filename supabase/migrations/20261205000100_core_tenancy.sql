-- M1 Task 2: core tenancy schema.
-- Every tenant table carries institute_id and has RLS enabled; policies arrive in 20261205000200.

create schema if not exists app;
grant usage on schema app to anon, authenticated, service_role;

create type app.user_role as enum (
  'platform_owner', 'owner', 'admin', 'accountant', 'teacher', 'student', 'guardian'
);
create type app.institute_status as enum ('active', 'suspended');

create or replace function app.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Plans: assigned manually by the platform owner in v1 (PRD 2, 6.10).
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) between 1 and 100),
  student_limit integer check (student_limit is null or student_limit >= 0),
  staff_limit integer check (staff_limit is null or staff_limit >= 0),
  messaging_quota integer check (messaging_quota is null or messaging_quota >= 0),
  features jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.institutes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null check (length(btrim(name)) between 1 and 200),
  status app.institute_status not null default 'active',
  plan_id uuid references public.plans (id) on delete set null,
  logo_key text,
  timezone text not null default 'Asia/Kolkata',
  currency char(3) not null default 'INR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Keep in sync with RESERVED_SUBDOMAINS / SLUG_PATTERN in src/lib/tenant/host.ts.
  constraint institutes_slug_format check (
    slug ~ '^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$'
    and slug not in ('www', 'admin', 'app', 'api', 'auth', 'mail', 'static', 'assets')
  )
);

create table public.institute_settings (
  institute_id uuid primary key references public.institutes (id) on delete cascade,
  attendance_edit_window_days integer not null default 3
    check (attendance_edit_window_days between 0 and 365),
  low_attendance_threshold integer not null default 75
    check (low_attendance_threshold between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function app.create_institute_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.institute_settings (institute_id) values (new.id);
  return new;
end;
$$;

create trigger institutes_create_settings
  after insert on public.institutes
  for each row execute function app.create_institute_settings();

-- One profile per auth user. Users belong to exactly one institute, except the platform owner (PRD 6.1).
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  institute_id uuid references public.institutes (id) on delete restrict,
  role app.user_role not null,
  full_name text not null check (length(btrim(full_name)) between 1 and 200),
  email text,
  phone text check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_institute_matches_role check ((role = 'platform_owner') = (institute_id is null))
);

create index profiles_institute_id_idx on public.profiles (institute_id);

-- Gap-free per-institute sequences: roll numbers, receipt numbers (roadmap A9).
create table public.institute_counters (
  institute_id uuid not null references public.institutes (id) on delete cascade,
  kind text not null check (kind ~ '^[a-z_]{1,32}$'),
  next_value bigint not null default 1 check (next_value >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (institute_id, kind)
);

-- Returns the next value and advances the counter atomically (the row lock serialises callers).
create or replace function app.next_counter(p_institute uuid, p_kind text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_value bigint;
begin
  insert into public.institute_counters as c (institute_id, kind, next_value)
  values (p_institute, p_kind, 2)
  on conflict (institute_id, kind) do update set next_value = c.next_value + 1
  returning c.next_value - 1 into v_value;
  return v_value;
end;
$$;

revoke execute on function app.next_counter(uuid, text) from public, anon, authenticated;

create trigger plans_updated_at before update on public.plans
  for each row execute function app.set_updated_at();
create trigger institutes_updated_at before update on public.institutes
  for each row execute function app.set_updated_at();
create trigger institute_settings_updated_at before update on public.institute_settings
  for each row execute function app.set_updated_at();
create trigger profiles_updated_at before update on public.profiles
  for each row execute function app.set_updated_at();
create trigger institute_counters_updated_at before update on public.institute_counters
  for each row execute function app.set_updated_at();

alter table public.plans enable row level security;
alter table public.institutes enable row level security;
alter table public.institute_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.institute_counters enable row level security;
