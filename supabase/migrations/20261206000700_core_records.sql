-- M2 Task 3: core records — students, guardians, batches, enrollments (PRD 6.2, 6.3).
-- Reads are opened by policies in 20261206000800; every write goes through the RPCs in
-- 20261206000900, so `authenticated` gets no insert/update/delete grant on these tables.

create extension if not exists pg_trgm with schema extensions;

create type app.student_status as enum ('active', 'inactive', 'alumni');
create type app.gender as enum ('female', 'male', 'other');
create type app.guardian_relation as enum ('mother', 'father', 'guardian', 'other');
create type app.enrollment_end_reason as enum ('transfer', 'left', 'completed');

-- Roll numbers restart each year: counter kinds now include `roll:2026` style keys.
alter table public.institute_counters drop constraint institute_counters_kind_check;
alter table public.institute_counters
  add constraint institute_counters_kind_check check (kind ~ '^[a-z_]{1,32}(:[0-9]{4})?$');

create table public.students (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes (id) on delete cascade,
  roll_number text not null,
  full_name text not null check (length(btrim(full_name)) between 2 and 100),
  date_of_birth date,
  gender app.gender,
  phone text check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  address text check (address is null or length(address) <= 300),
  admission_date date not null,
  status app.student_status not null default 'active',
  profile_id uuid unique references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint students_roll_unique unique (institute_id, roll_number)
);

create index students_institute_status_idx on public.students (institute_id, status);
create index students_full_name_trgm_idx on public.students using gin (full_name extensions.gin_trgm_ops);

create table public.guardians (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes (id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 2 and 100),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  email text,
  profile_id uuid unique references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One guardian per phone per institute: siblings share the same guardian row.
  constraint guardians_phone_unique unique (institute_id, phone)
);

create table public.student_guardians (
  student_id uuid not null references public.students (id) on delete cascade,
  guardian_id uuid not null references public.guardians (id) on delete cascade,
  institute_id uuid not null references public.institutes (id) on delete cascade,
  relation app.guardian_relation not null,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (student_id, guardian_id)
);

create unique index student_guardians_one_primary_idx on public.student_guardians (student_id) where is_primary;
create index student_guardians_guardian_idx on public.student_guardians (guardian_id);

create table public.batches (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes (id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 80),
  subjects text[] not null default '{}',
  -- [{ "day": 1-7, "start": "HH:MM", "end": "HH:MM" }], validated by the app and save_batch.
  schedule jsonb not null default '[]' check (jsonb_typeof(schedule) = 'array'),
  capacity integer check (capacity between 1 and 500), -- null = unlimited
  fee_plan_id uuid, -- references fee_plans from M3
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index batches_name_unique_idx on public.batches (institute_id, lower(name));

create table public.batch_teachers (
  batch_id uuid not null references public.batches (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  institute_id uuid not null references public.institutes (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (batch_id, profile_id)
);

create index batch_teachers_profile_idx on public.batch_teachers (profile_id);

-- Enrollment history: a transfer closes one row and opens another; rows are never deleted.
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  batch_id uuid not null references public.batches (id) on delete cascade,
  started_on date not null,
  ended_on date,
  end_reason app.enrollment_end_reason,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint enrollments_end_pair check ((ended_on is null) = (end_reason is null)),
  constraint enrollments_end_after_start check (ended_on is null or ended_on >= started_on)
);

create unique index enrollments_one_open_idx on public.enrollments (student_id, batch_id) where ended_on is null;
create index enrollments_open_batch_idx on public.enrollments (batch_id) where ended_on is null;
create index enrollments_student_idx on public.enrollments (student_id);

create trigger students_updated_at before update on public.students
  for each row execute function app.set_updated_at();
create trigger guardians_updated_at before update on public.guardians
  for each row execute function app.set_updated_at();
create trigger student_guardians_updated_at before update on public.student_guardians
  for each row execute function app.set_updated_at();
create trigger batches_updated_at before update on public.batches
  for each row execute function app.set_updated_at();
create trigger batch_teachers_updated_at before update on public.batch_teachers
  for each row execute function app.set_updated_at();
create trigger enrollments_updated_at before update on public.enrollments
  for each row execute function app.set_updated_at();

alter table public.students enable row level security;
alter table public.guardians enable row level security;
alter table public.student_guardians enable row level security;
alter table public.batches enable row level security;
alter table public.batch_teachers enable row level security;
alter table public.enrollments enable row level security;

revoke insert, update, delete on public.students, public.guardians, public.student_guardians,
  public.batches, public.batch_teachers, public.enrollments from anon, authenticated;
