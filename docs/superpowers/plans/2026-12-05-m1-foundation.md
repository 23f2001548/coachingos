# M1 Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A multi-tenant Next.js app where each institute lives on its own subdomain, users sign in by email/phone with password or OTP, roles are enforced, and Postgres RLS guarantees no institute can see another's data.

**Architecture:** Next.js App Router; a proxy (middleware) maps `{slug}.ROOT` to `/t/{slug}/…`. Supabase holds auth and data; tenant context comes from `profiles` via `security definer` SQL helpers used by every RLS policy (roadmap A3). Role changes go through SQL RPCs that also write the audit log.

**Tech Stack:** Next.js (latest, App Router, TypeScript strict), Tailwind, `@supabase/supabase-js`, `@supabase/ssr`, Supabase CLI (local Docker stack), pgTAP, Vitest, Playwright, next-intl, zod, tsx.

**Spec:** `docs/specs/2026-12-prd-coaching-platform.md` · Roadmap: `docs/superpowers/plans/2026-12-05-coachingos-roadmap.md` (decisions A1–A15 apply).

**Prerequisites:** Node ≥ 22, Docker Desktop running (Supabase local stack), Chromium for Playwright (`npx playwright install chromium`).

> **Execution mode (2026-12-05): no database yet.** By user decision, Docker and local Supabase are skipped for now and `.env.local` holds placeholder keys. SQL migrations and pgTAP tests are written but **not run**; `database.types.ts` is hand-written to match the migrations. Verification for now = `npm run typecheck`, `npm test`, `npm run build`. When a real Supabase project (or Docker) is available: run `supabase db push` / `supabase test db`, regenerate types with `npm run db:types`, then run Task 11's e2e suite.

## Global Constraints

- Every tenant table has `institute_id uuid not null`, `created_at`, `updated_at`; isolation enforced by Row-Level Security "not only in application code" (PRD 6.1).
- Users belong to exactly one institute, except the platform owner (PRD 6.1).
- Login by email or phone, with OTP or password (PRD 6.1). No self sign-up.
- Rate limiting on login and OTP (PRD 7).
- Audit log for role changes (PRD 7).
- Roles: `owner`, `admin`, `accountant`, `teacher`, `student`, `guardian`, `platform_owner`. Owner and admin share the "Owner/Admin" column of PRD §4, except only an owner can grant or remove `owner`.
- Subdomain per tenant, e.g. `abc.yourapp.com` (PRD 6.1). Reserved subdomains: `www, admin, app, api, auth, mail, static, assets`.
- The service-role key is used only in `src/lib/supabase/admin.ts` (marked `server-only`) and `scripts/`.
- All user-facing strings come from `messages/en.json` (next-intl); `messages/hi.json` exists with the same keys.
- Mobile-first layouts; tap targets ≥ 44 px; WCAG AA contrast (PRD 7).

## Review Focus

1. **A user from institute A signs in on B's subdomain** → sign-in is refused with `auth.errors.wrongInstitute` and no session cookie remains. Pinned in Task 9 (unit) and Task 11 (e2e).
2. **Institute suspended while staff are logged in** → their next request sees zero rows (DB) and the subdomain shows the suspended page. Pinned in Task 3 (pgTAP) and Task 11 (e2e).
3. **Odd hosts**: uppercase, port, `www`, nested subdomain, foreign domain, reserved slug, `ROOT/t/alpha/...` path spoofing → marketing/404, never another tenant's page. Pinned in Task 6.
4. **Deactivated staff or auth user without a profile** still holding a valid JWT → zero rows everywhere. Pinned in Task 3.
5. **Demoting or deactivating the last active owner** → refused, so an institute can never be locked out. Pinned in Task 5.

---

### Task 1: Scaffold app and tooling

**Files:**
- Create (generator): `package.json`, `tsconfig.json`, `next.config.ts`, `src/app/layout.tsx`, `src/app/(marketing)/page.tsx` (move generated `page.tsx` here), Tailwind config
- Create: `vitest.config.ts`, `playwright.config.ts`, `.env.example`, `.gitignore` additions, `src/i18n/request.ts`, `messages/en.json`, `messages/hi.json`, `tests/unit/i18n.test.ts`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:db` (`supabase test db`), `test:e2e` (`playwright test`), `db:types` (`supabase gen types typescript --local --schema public,app > src/lib/supabase/database.types.ts`); path alias `@/*` → `src/*`; env vars listed below.

- [ ] **Step 1: Generate the app and init git**

```bash
npx create-next-app@latest . --ts --app --src-dir --eslint --tailwind --import-alias "@/*" --use-npm --no-turbopack
git init && git add -A && git commit -m "chore: scaffold Next.js app"
```

- [ ] **Step 2: Install dev and runtime deps**

```bash
npm i @supabase/supabase-js @supabase/ssr next-intl zod server-only
npm i -D vitest @vitest/coverage-v8 @playwright/test supabase tsx
npx playwright install chromium
```

- [ ] **Step 3: Write `.env.example`**

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
APP_ROOT_DOMAIN=localhost:3000
```

Copy to `.env.local`; keys are filled in Task 2 from `npx supabase status`.

- [ ] **Step 4: Write the failing i18n parity test** (`tests/unit/i18n.test.ts`)

```ts
import en from '@/../messages/en.json';
import hi from '@/../messages/hi.json';
const keys = (o: object, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
test('hi has exactly the same keys as en', () => {
  expect(keys(hi).sort()).toEqual(keys(en).sort());
});
```

- [ ] **Step 5: Run it — expect FAIL** (`npm test` → cannot resolve `messages/en.json`)

- [ ] **Step 6: Configure next-intl without locale routing** — `src/i18n/request.ts` reads cookie `NEXT_LOCALE` (`en` | `hi`, default `en`) and loads `messages/{locale}.json`; wrap `next.config.ts` with `createNextIntlPlugin()`. Create `messages/en.json` and `messages/hi.json` with `{ "common": { "appName": "CoachingOS" } }` (Hindi value may stay English until M9). `vitest.config.ts`: `resolve.alias['@'] = './src'`, `test.include = ['tests/unit/**/*.test.ts']`, `globals: true`. `playwright.config.ts`: `testDir: 'e2e'`, `use.baseURL: 'http://localhost:3000'`, `webServer: { command: 'npm run dev', url: 'http://localhost:3000', reuseExistingServer: true }`.

- [ ] **Step 7: Run `npm test` and `npm run typecheck` — expect PASS**

- [ ] **Step 8: Commit** — `git commit -am "chore: tooling, i18n, test runners"`

---

### Task 2: Supabase local stack and core tenancy schema

**Files:**
- Create: `supabase/config.toml` (via `npx supabase init`), `supabase/migrations/20261205000100_core_tenancy.sql`, `supabase/tests/_helpers.psql`, `supabase/tests/001_schema.test.sql`

**Interfaces:**
- Produces (SQL): schema `app`; enums `app.user_role` (`platform_owner, owner, admin, accountant, teacher, student, guardian`), `app.institute_status` (`active, suspended`); tables `public.plans(id, name, student_limit int, staff_limit int, messaging_quota int, features jsonb default '{}')`, `public.institutes(id, slug text unique, name, status app.institute_status default 'active', plan_id → plans null, logo_key text null, timezone text default 'Asia/Kolkata', currency char(3) default 'INR')`, `public.institute_settings(institute_id pk → institutes, attendance_edit_window_days int default 3, low_attendance_threshold int default 75 check 0..100)` (row auto-created by trigger on institute insert), `public.profiles(id uuid pk → auth.users on delete cascade, institute_id → institutes null, role app.user_role, full_name text not null, email text null, phone text null, is_active bool default true)`, `public.institute_counters(institute_id, kind text, next_value bigint default 1, pk(institute_id, kind))`; function `app.set_updated_at()` trigger on every table; function `app.next_counter(p_institute uuid, p_kind text) returns bigint`.
- Produces (test helpers, `supabase/tests/_helpers.psql`, loaded with `\ir _helpers.psql` after `begin;`): `tests.create_institute(slug text) returns uuid`, `tests.create_user(email text, slug text, role app.user_role) returns uuid` (inserts `auth.users` + `profiles`; `slug` null for platform owner), `tests.institute_id(slug text) returns uuid`, `tests.profile_id(email text) returns uuid` (security definer, so it works while authenticated as any user), `tests.authenticate_as(email text)` (sets `role` = `authenticated` and `request.jwt.claims` = `{"sub": <id>, "role": "authenticated"}` via `set_config(..., true)`), `tests.authenticate_anon()`. Call `reset role;` to return to superuser inside a test.

- [ ] **Step 1: Init and start Supabase**

```bash
npx supabase init
npx supabase start
npx supabase status   # copy API URL, anon key, service_role key into .env.local
```

In `supabase/config.toml` set `[auth] enable_signup = false`, `site_url = "http://localhost:3000"`, `additional_redirect_urls = ["http://*.localhost:3000"]`; `[auth.rate_limit] sign_in_sign_ups = 30`, `token_verifications = 30`, `email_sent = 4`, `sms_sent = 10`; `[auth.sms] enable_signup = false`, `enable_confirmations = false`, and `[auth.sms.test_otp]` entry `919999900001 = "123456"` (local only, used by Task 11).

- [ ] **Step 2: Write helpers and the failing schema test** (`supabase/tests/001_schema.test.sql`)

```sql
begin;
\ir _helpers.psql
select plan(9);
select has_table('public','institutes');
select has_table('public','profiles');
select has_table('public','institute_settings');
select throws_ok($$insert into institutes(slug,name) values ('Alpha','X')$$, '23514', null, 'uppercase slug rejected');
select throws_ok($$insert into institutes(slug,name) values ('admin','X')$$, '23514', null, 'reserved slug rejected');
select throws_ok($$insert into institutes(slug,name) values ('a','X')$$, '23514', null, 'too-short slug rejected');
select lives_ok($$insert into institutes(slug,name) values ('abc-coaching','X')$$, 'valid slug accepted');
select is((select count(*) from institute_settings s join institutes i on i.id=s.institute_id where i.slug='abc-coaching'), 1::bigint, 'settings row auto-created');
select throws_ok($$insert into profiles(id, institute_id, role, full_name)
  values (gen_random_uuid(), null, 'teacher', 'X')$$, '23514', null, 'non-platform role requires institute');
select * from finish();
rollback;
```

(The last insert fails the role/institute check before the FK is evaluated.) If `\ir` is not supported by the CLI's runner, inline the helper definitions at the top of each test file instead and note it in the commit.

- [ ] **Step 3: Run `npm run test:db` — expect FAIL** (tables missing)

- [ ] **Step 4: Write the migration** with the tables/enums above plus these exact constraints:

```sql
constraint institutes_slug_format check (
  slug ~ '^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$'
  and slug not in ('www','admin','app','api','auth','mail','static','assets'))
constraint profiles_institute_matches_role check ((role = 'platform_owner') = (institute_id is null))
```

Enable RLS on every table in this migration (policies come in Task 3). `app.next_counter` body: `update institute_counters set next_value = next_value + 1 where institute_id = p_institute and kind = p_kind returning next_value - 1`; if no row, `insert … values (p_institute, p_kind, 2) on conflict do update set next_value = institute_counters.next_value + 1 returning next_value - 1`.

- [ ] **Step 5: `npx supabase db reset && npm run test:db` — expect PASS**

- [ ] **Step 6: Commit** — `git add supabase && git commit -m "feat(db): core tenancy schema"`

---

### Task 3: Tenant context helpers, RLS policies, isolation tests

**Files:**
- Create: `supabase/migrations/20261205000200_tenant_rls.sql`, `supabase/tests/000_rls_guard.test.sql`, `supabase/tests/002_isolation.test.sql`

**Interfaces:**
- Consumes: Task 2 tables and test helpers.
- Produces (SQL, all `stable security definer set search_path = ''`, `execute` granted to `authenticated`, `usage on schema app` granted to `anon, authenticated`):
  - `app.current_institute_id() returns uuid` — the caller's `profiles.institute_id` when the profile `is_active` and the institute `status = 'active'`; else NULL.
  - `app.current_role() returns app.user_role` — same conditions (for `platform_owner`: active profile only).
  - `app.is_platform_owner() returns boolean`.
  - `app.has_role(variadic p_roles app.user_role[]) returns boolean` — `app.current_role() = any(p_roles)` and `app.current_institute_id() is not null`.
- Policies (always `(select app.fn())` form):
  - `institutes`: select where `id = (select app.current_institute_id())` or platform owner; update by platform owner only (institute self-edit arrives with branding in M8).
  - `profiles`: select own row only while `(select app.current_institute_id()) is not null or (select app.is_platform_owner())` (so deactivated users and suspended institutes see nothing); or same institute when caller role ∈ (owner, admin, accountant, teacher); platform owner all. No insert/update/delete policies (writes go through Task 5 RPCs or service role).
  - `institute_settings`: select same institute; update when `app.has_role('owner','admin')`.
  - `plans`: select by platform owner, or the row referenced by the caller's institute.
  - `institute_counters`, `audit_logs` (Task 4): no direct-access policies except those Task 4 defines.
- Rule for all future migrations: tenant tables use `institute_id = (select app.current_institute_id())` plus role checks.

- [ ] **Step 1: Write the RLS guard test** (`000_rls_guard.test.sql`)

```sql
begin;
select plan(2);
select is(
  (select array_agg(c.relname::text order by 1) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  null, 'every public table has RLS enabled');
select is(
  (select array_agg(distinct t.table_name::text) from information_schema.columns t
   where t.table_schema = 'public' and t.column_name = 'institute_id'
     and t.table_name not in ('institute_counters')
     and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t.table_name)),
  null, 'every tenant table has at least one policy');
select * from finish();
rollback;
```

- [ ] **Step 2: Write the isolation test** (`002_isolation.test.sql`). Setup as superuser: institutes `alpha`, `beta`; users `owner@alpha.test` (owner), `student@alpha.test` (student), `owner@beta.test` (owner), `root@platform.test` (platform_owner, slug null), `ghost@alpha.test` (insert into `auth.users` only, no profile). Assertions, in order:

```sql
select tests.authenticate_as('owner@alpha.test');
select results_eq('select slug from institutes', $$values ('alpha'::text)$$, 'alpha owner sees only alpha');
select is((select count(*) from profiles), 2::bigint, 'alpha owner sees alpha profiles only');
update institutes set name = 'Hacked' where slug = 'beta';
select tests.authenticate_as('student@alpha.test');
select is((select count(*) from profiles), 1::bigint, 'student sees only self');
select tests.authenticate_as('ghost@alpha.test');
select is((select count(*) from institutes), 0::bigint, 'auth user without profile sees nothing');
select tests.authenticate_anon();
select is((select count(*) from institutes), 0::bigint, 'anon sees nothing');
select tests.authenticate_as('root@platform.test');
select is((select count(*) from institutes), 2::bigint, 'platform owner sees all');
reset role;
select is((select name from institutes where slug = 'beta'), 'beta', 'cross-tenant update had no effect');
update profiles set is_active = false where email = 'student@alpha.test';
select tests.authenticate_as('student@alpha.test');
select is((select count(*) from profiles), 0::bigint, 'deactivated profile sees nothing');
reset role;
update institutes set status = 'suspended' where slug = 'alpha';
select tests.authenticate_as('owner@alpha.test');
select is(app.current_institute_id(), null, 'suspended institute yields no tenant context');
select is((select count(*) from profiles), 0::bigint, 'suspended institute sees nothing');
```

(`tests.create_institute(slug)` sets `name = slug`.)

- [ ] **Step 3: Run `npm run test:db` — expect FAIL** (guard fails: tables without policies; isolation fails: zero rows / functions missing)

- [ ] **Step 4: Write the migration** with the functions and policies above.

- [ ] **Step 5: `npx supabase db reset && npm run test:db` — expect PASS (all files)**

- [ ] **Step 6: Commit** — `git commit -am "feat(db): tenant context helpers and RLS policies"`

---

### Task 4: Append-only audit log

**Files:**
- Create: `supabase/migrations/20261205000300_audit_log.sql`, `supabase/tests/003_audit.test.sql`

**Interfaces:**
- Produces: table `public.audit_logs(id bigint identity pk, institute_id uuid null, actor_id uuid null, action text not null, entity_type text not null, entity_id text null, before jsonb null, after jsonb null, reason text null, created_at timestamptz default now())`; function `app.write_audit(p_action text, p_entity_type text, p_entity_id text, p_before jsonb, p_after jsonb, p_reason text, p_institute_id uuid default null) returns bigint` (security definer; `actor_id = auth.uid()`; `institute_id = coalesce(p_institute_id, app.current_institute_id())`, where `p_institute_id` is honoured only for the platform owner or when `auth.uid()` is null (service role / scripts)). Not granted to `authenticated` directly — only called from other security definer RPCs.
- Policies: select where `institute_id = (select app.current_institute_id()) and app.has_role('owner','admin')`, or platform owner. No insert/update/delete policies. Triggers `before update or delete` raise `'audit_logs is append-only'` (errcode `P0001`).

- [ ] **Step 1: Write failing tests** (`003_audit.test.sql`; setup as superuser: institutes `alpha`, `beta`; users `owner@alpha.test` owner, `teacher@alpha.test` teacher, `owner@beta.test` owner):

```sql
select tests.authenticate_as('owner@alpha.test');
select throws_ok($$insert into audit_logs(action, entity_type) values ('x','y')$$, '42501', null, 'direct insert forbidden');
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
```

- [ ] **Step 2: Run — expect FAIL**
- [ ] **Step 3: Write the migration**
- [ ] **Step 4: `npx supabase db reset && npm run test:db` — expect PASS**
- [ ] **Step 5: Commit** — `git commit -am "feat(db): append-only audit log"`

---

### Task 5: Membership RPCs (role change, activate/deactivate)

**Files:**
- Create: `supabase/migrations/20261205000400_membership_rpcs.sql`, `supabase/tests/004_membership.test.sql`

**Interfaces:**
- Consumes: `app.has_role`, `app.current_institute_id`, `app.write_audit`.
- Produces (both `security definer`, granted to `authenticated`, in `public` so PostgREST exposes them):
  - `public.change_member_role(p_profile_id uuid, p_new_role app.user_role, p_reason text) returns void`
  - `public.set_member_active(p_profile_id uuid, p_active boolean, p_reason text) returns void`
- Error contract (TS maps these in Task 10):
  - caller not owner/admin, or target not in caller's institute → `42501` message `forbidden`
  - `p_new_role` not in (owner, admin, accountant, teacher) → `22023` `invalid_role`
  - granting or removing `owner` by a non-owner → `42501` `forbidden`
  - result would leave zero active owners → `P0001` `last_owner`
  - blank/null reason → `22023` `reason_required`
- Audit actions: `member.role_changed` (before/after `{"role": …}`), `member.activated` / `member.deactivated`.

- [ ] **Step 1: Write failing tests** (`004_membership.test.sql`; users: `owner@alpha.test` owner, `admin@alpha.test` admin, `teacher@alpha.test` teacher, `owner@beta.test`). One assertion per error-contract line, plus:

```sql
select tests.authenticate_as('admin@alpha.test');
select lives_ok($$select change_member_role(tests.profile_id('teacher@alpha.test'), 'accountant', 'moved to fees')$$);
reset role;
select is((select role::text from profiles where email='teacher@alpha.test'), 'accountant');
select is((select after->>'role' from audit_logs where action='member.role_changed'), 'accountant');
select tests.authenticate_as('owner@alpha.test');
select throws_ok($$select change_member_role(tests.profile_id('owner@alpha.test'), 'admin', 'x')$$, 'P0001', 'last_owner');
select throws_ok($$select set_member_active(tests.profile_id('owner@alpha.test'), false, 'x')$$, 'P0001', 'last_owner');
select tests.authenticate_as('owner@beta.test');
select throws_ok($$select set_member_active(tests.profile_id('teacher@alpha.test'), false, 'x')$$, '42501', 'forbidden');
```

(IDs come from `tests.profile_id`, never from a query run as the caller. A target outside the caller's institute must raise `forbidden`, the same as a missing profile, so the RPC never reveals whether an ID exists.)

- [ ] **Step 2: Run — expect FAIL**
- [ ] **Step 3: Write the migration** — lock the target profile row `for update` and count active owners in the same transaction so two concurrent demotions cannot both pass.
- [ ] **Step 4: `npx supabase db reset && npm run test:db` — expect PASS**
- [ ] **Step 5: Commit** — `git commit -am "feat(db): audited membership RPCs"`

---

### Task 6: Host parsing and rewrite resolution (pure TS)

**Files:**
- Create: `src/lib/tenant/host.ts`, `tests/unit/host.test.ts`

**Interfaces:**
- Produces:
  - `export const RESERVED_SUBDOMAINS: readonly string[]` (same eight as Global Constraints)
  - `export type HostTarget = { kind: 'marketing' } | { kind: 'platform' } | { kind: 'tenant'; slug: string } | { kind: 'invalid' }`
  - `export function parseHost(host: string | null, rootDomain: string): HostTarget`
  - `export function resolveRewrite(pathname: string, target: HostTarget): { type: 'rewrite'; pathname: string } | { type: 'next' } | { type: 'not-found' }`

- [ ] **Step 1: Write failing tests**

```ts
const R = 'yourapp.com';
test.each([
  ['abc.yourapp.com', { kind: 'tenant', slug: 'abc' }],
  ['ABC.YourApp.com:443', { kind: 'tenant', slug: 'abc' }],
  ['yourapp.com', { kind: 'marketing' }],
  ['www.yourapp.com', { kind: 'marketing' }],
  ['admin.yourapp.com', { kind: 'platform' }],
  ['api.yourapp.com', { kind: 'invalid' }],
  ['a.b.yourapp.com', { kind: 'invalid' }],
  ['evil.com', { kind: 'invalid' }],
  ['abcyourapp.com', { kind: 'invalid' }],
  ['-bad.yourapp.com', { kind: 'invalid' }],
  [null, { kind: 'invalid' }],
])('parseHost(%s)', (host, expected) => expect(parseHost(host, R)).toEqual(expected));

test('local dev root with port', () =>
  expect(parseHost('alpha.localhost:3000', 'localhost:3000')).toEqual({ kind: 'tenant', slug: 'alpha' }));

test.each([
  ['/dashboard', { kind: 'tenant', slug: 'abc' }, { type: 'rewrite', pathname: '/t/abc/dashboard' }],
  ['/', { kind: 'tenant', slug: 'abc' }, { type: 'rewrite', pathname: '/t/abc' }],
  ['/institutes', { kind: 'platform' }, { type: 'rewrite', pathname: '/platform/institutes' }],
  ['/t/alpha/dashboard', { kind: 'marketing' }, { type: 'not-found' }],
  ['/platform', { kind: 'marketing' }, { type: 'not-found' }],
  ['/about', { kind: 'marketing' }, { type: 'next' }],
  ['/x', { kind: 'invalid' }, { type: 'not-found' }],
])('resolveRewrite(%s)', (path, target, expected) => expect(resolveRewrite(path, target as HostTarget)).toEqual(expected));
```

Slug validity in `parseHost` uses the same regex as the DB constraint (Task 2). `/api/*` and `/_next/*` are excluded by the proxy matcher (Task 7), not here.

- [ ] **Step 2: `npm test` — expect FAIL**
- [ ] **Step 3: Implement**
- [ ] **Step 4: `npm test` — expect PASS**
- [ ] **Step 5: Commit** — `git commit -am "feat: host parsing and rewrite resolution"`

---

### Task 7: Supabase clients, proxy, tenant layout

**Files:**
- Create: `src/lib/supabase/server.ts`, `src/lib/supabase/client.ts`, `src/lib/supabase/admin.ts`, `src/lib/supabase/database.types.ts` (generated), `src/proxy.ts` (`src/middleware.ts` if the installed Next is 15), `src/lib/tenant/get-tenant.ts`, `src/app/t/[tenant]/layout.tsx`, `src/app/t/[tenant]/not-found.tsx`, `src/app/t/[tenant]/suspended.tsx`, `supabase/migrations/20261205000500_public_tenant.sql`, `supabase/tests/005_public_tenant.test.sql`

**Interfaces:**
- Consumes: `parseHost`, `resolveRewrite` (Task 6).
- Produces:
  - `createServerSupabase(): Promise<SupabaseClient<Database>>` (cookies via `next/headers`), `createBrowserSupabase(): SupabaseClient<Database>`, `createAdminSupabase(): SupabaseClient<Database>` (first line `import 'server-only'`).
  - SQL `public.get_public_tenant(p_slug text) returns table(id uuid, slug text, name text, logo_key text, status app.institute_status)` — security definer, granted to `anon, authenticated`, returns at most one row, exposes no other columns.
  - `export type PublicTenant = { id: string; slug: string; name: string; logoKey: string | null; status: 'active' | 'suspended' }`; `getTenant(slug: string): Promise<PublicTenant | null>` wrapped in React `cache()`.
  - Proxy: refreshes the Supabase session cookie (`@supabase/ssr` pattern), then applies `resolveRewrite(parseHost(req.headers.get('host'), process.env.APP_ROOT_DOMAIN!))`. Matcher excludes `/_next`, `/api`, static files.
  - Layout: `getTenant(params.tenant)`: null → `notFound()`; `status === 'suspended'` → render `<Suspended name=… />` instead of children; else children.

- [ ] **Step 1: Write failing pgTAP** (`005_public_tenant.test.sql`): as anon, `get_public_tenant('alpha')` returns 1 row with slug `alpha`; `get_public_tenant('nope')` returns 0 rows; `select is(pg_get_function_result('public.get_public_tenant(text)'::regprocedure), 'TABLE(id uuid, slug text, name text, logo_key text, status app.institute_status)')` so no extra column can leak.
- [ ] **Step 2: Run — expect FAIL**; write migration; `npx supabase db reset && npm run test:db` — PASS.
- [ ] **Step 3: `npm run db:types`** and implement clients, `getTenant`, proxy, layout, the not-found and suspended pages (copy from `messages/en.json` keys `tenant.notFound.title`, `tenant.suspended.title`, `tenant.suspended.body`).
- [ ] **Step 4: Verify manually** — `npm run dev`, open `http://nope.localhost:3000` → "Institute not found"; `http://localhost:3000/t/x` → 404. (Seeded tenants arrive in Task 8; full coverage in Task 11.) Run `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** — `git commit -am "feat: Supabase clients, subdomain proxy, tenant layout"`

---

### Task 8: Seed data and bootstrap scripts

**Files:**
- Create: `supabase/seed.sql`, `scripts/create-platform-owner.ts`, `scripts/bootstrap-institute.ts`, `scripts/lib/args.ts`, `scripts/lib/service-client.ts`, `tests/unit/args.test.ts`

**Interfaces:**
- Produces:
  - Local seed (applied by `supabase db reset`): institutes `alpha` ("Alpha Academy") and `beta` ("Beta Classes"); per institute one user per role `owner|admin|accountant|teacher|student|guardian` with email `{role}@{slug}.test`; `root@platform.test` as platform owner; alpha teacher also has phone `+919999900001` (matches the test OTP in `config.toml`). Passwords are set with `crypt('password123', gen_salt('bf'))` in the seed only, and `email_confirmed_at = now()`, `phone_confirmed_at = now()`.
  - `parseArgs(argv: string[], required: string[]): Record<string, string>` — throws `Error('Missing --<name>')` for each absent required flag.
  - `npx tsx scripts/create-platform-owner.ts --email <e> --name <n>` and `npx tsx scripts/bootstrap-institute.ts --slug <s> --name <n> --owner-email <e> --owner-name <n>`: use `createServiceClient()` from `scripts/lib/service-client.ts` (cannot import `src/lib/supabase/admin.ts`, whose `server-only` import throws outside Next; scripts run as `npx tsx --env-file=.env.local …`), create the auth user with `auth.admin.inviteUserByEmail` (sends a set-password email), insert the profile, write `app.write_audit('institute.created' | 'platform_owner.created', …)` via an RPC-free direct insert as service role. Exit code 1 with a message on any error.

- [ ] **Step 1: Write failing test** (`tests/unit/args.test.ts`): `parseArgs(['--slug','abc','--name','A B'], ['slug','name'])` → `{slug:'abc', name:'A B'}`; missing `--name` → throws `Missing --name`.
- [ ] **Step 2: `npm test` — FAIL**; implement `scripts/lib/args.ts`; `npm test` — PASS.
- [ ] **Step 3: Write `seed.sql` and the two scripts**
- [ ] **Step 4: Verify** — `npx supabase db reset` completes; `npm run test:db` still PASS; `http://alpha.localhost:3000` renders the tenant layout with "Alpha Academy".
- [ ] **Step 5: Commit** — `git commit -am "chore: local seed and bootstrap scripts"`

---

### Task 9: Permissions matrix, identifier parsing, auth error mapping, session context

**Files:**
- Create: `src/lib/auth/permissions.ts`, `src/lib/auth/identifier.ts`, `src/lib/auth/errors.ts`, `src/lib/auth/session.ts`, `tests/unit/permissions.test.ts`, `tests/unit/identifier.test.ts`, `tests/unit/auth-errors.test.ts`, `tests/unit/tenant-access.test.ts`

**Interfaces:**
- Produces:
  - `export type Role = Database['app']['Enums']['user_role']`
  - `export type Capability = 'staff.manage' | 'settings.manage' | 'students.edit' | 'students.view' | 'attendance.mark' | 'payments.record' | 'fees.view' | 'notices.post' | 'exams.manage' | 'exams.view' | 'admitCards.generate' | 'admitCards.viewOwn' | 'reports.all' | 'reports.fees' | 'reports.attendance'`
  - `can(role: Role, cap: Capability): boolean` — role-level grant only; row scope ("own batches", "own only") is enforced by RLS in later milestones.
  - `normalizeIdentifier(input: string): { type: 'email'; email: string } | { type: 'phone'; phone: string } | { type: 'invalid' }` — phone output E.164 India.
  - `mapAuthError(err: { status?: number; code?: string } | null): AuthErrorKey`, where `AuthErrorKey` is a message key under `auth.errors.*`.
  - `checkTenantAccess(profile: { role: Role; instituteSlug: string | null; isActive: boolean } | null, tenantSlug: string): 'ok' | 'no-profile' | 'wrong-tenant'`
  - `getSessionContext(tenantSlug: string): Promise<SessionContext | null>` with `SessionContext = { userId: string; instituteId: string; role: Role; fullName: string }` — returns null unless `checkTenantAccess` is `'ok'`.
  - `requireRole(tenantSlug: string, roles: Role[]): Promise<SessionContext>` — no session → `redirect('/login')`; wrong role → `forbidden()` (or `notFound()` if the Next version lacks `forbidden`).

- [ ] **Step 1: Write failing tests**

```ts
// permissions.test.ts — PRD §4 transcribed
test.each([
  ['owner','staff.manage',true], ['admin','staff.manage',true], ['accountant','staff.manage',false],
  ['teacher','students.view',true], ['teacher','students.edit',false],
  ['teacher','attendance.mark',true], ['accountant','attendance.mark',false],
  ['accountant','payments.record',true], ['teacher','payments.record',false],
  ['accountant','fees.view',true], ['teacher','fees.view',false], ['student','fees.view',true], ['guardian','fees.view',true],
  ['teacher','notices.post',true], ['accountant','notices.post',false],
  ['teacher','exams.manage',true], ['student','exams.manage',false], ['student','exams.view',true],
  ['teacher','admitCards.generate',true], ['student','admitCards.viewOwn',true], ['student','admitCards.generate',false],
  ['owner','reports.all',true], ['accountant','reports.fees',true], ['accountant','reports.all',false],
  ['teacher','reports.attendance',true], ['guardian','reports.attendance',false],
  ['platform_owner','payments.record',false],
] as const)('can(%s, %s) = %s', (r, c, e) => expect(can(r, c)).toBe(e));

// identifier.test.ts
test.each([
  ['98765 43210', { type: 'phone', phone: '+919876543210' }],
  ['+91-98765-43210', { type: 'phone', phone: '+919876543210' }],
  ['09876543210', { type: 'phone', phone: '+919876543210' }],
  [' Ravi@Example.COM ', { type: 'email', email: 'ravi@example.com' }],
  ['12345', { type: 'invalid' }],
  ['5876543210', { type: 'invalid' }],   // Indian mobiles start 6-9
  ['ravi@', { type: 'invalid' }],
])('normalizeIdentifier(%s)', (i, e) => expect(normalizeIdentifier(i)).toEqual(e));

// auth-errors.test.ts
test.each([
  [{ status: 429 }, 'auth.errors.rateLimited'],
  [{ code: 'over_sms_send_rate_limit' }, 'auth.errors.rateLimited'],
  [{ code: 'invalid_credentials' }, 'auth.errors.invalidCredentials'],
  [{ code: 'otp_expired' }, 'auth.errors.otpExpired'],
  [{ code: 'user_not_found' }, 'auth.errors.invalidCredentials'],   // don't reveal which accounts exist
  [{ code: 'something_new' }, 'auth.errors.generic'],
  [null, 'auth.errors.generic'],
])('mapAuthError(%j)', (e, k) => expect(mapAuthError(e)).toBe(k));

// tenant-access.test.ts
test('null profile', () => expect(checkTenantAccess(null, 'alpha')).toBe('no-profile'));
test('inactive profile', () => expect(checkTenantAccess({ role: 'teacher', instituteSlug: 'alpha', isActive: false }, 'alpha')).toBe('no-profile'));
test('other tenant', () => expect(checkTenantAccess({ role: 'owner', instituteSlug: 'beta', isActive: true }, 'alpha')).toBe('wrong-tenant'));
test('platform owner on tenant host', () => expect(checkTenantAccess({ role: 'platform_owner', instituteSlug: null, isActive: true }, 'alpha')).toBe('wrong-tenant'));
test('match', () => expect(checkTenantAccess({ role: 'owner', instituteSlug: 'alpha', isActive: true }, 'alpha')).toBe('ok'));
```

Add English copy for every `auth.errors.*` key to `messages/en.json` (and the same keys to `hi.json`): `rateLimited` = "Too many attempts. Please wait a minute and try again.", `invalidCredentials` = "Incorrect email/phone or password.", `otpExpired` = "This code has expired. Request a new one.", `wrongInstitute` = "This account does not belong to this institute.", `generic` = "Something went wrong. Please try again."

- [ ] **Step 2: `npm test` — FAIL**
- [ ] **Step 3: Implement** — `can` is a `Record<Role, ReadonlySet<Capability>>` lookup; `getSessionContext` calls `supabase.auth.getUser()` then `profiles.select('id, role, full_name, is_active, institute_id, institutes(slug)')` for that user.
- [ ] **Step 4: `npm test` and `npm run typecheck` — PASS**
- [ ] **Step 5: Commit** — `git commit -am "feat(auth): permissions, identifiers, error mapping, session context"`

---

### Task 10: Login, logout, staff management UI

**Files:**
- Create: `src/features/auth/actions.ts`, `src/app/t/[tenant]/login/page.tsx`, `src/features/auth/components/{PasswordForm,OtpForm}.tsx`, `src/app/t/[tenant]/(staff)/layout.tsx`, `src/app/t/[tenant]/(staff)/dashboard/page.tsx`, `src/app/t/[tenant]/(staff)/settings/staff/page.tsx`, `src/features/staff/actions.ts`, `src/features/staff/schemas.ts`, `src/features/staff/components/{StaffTable,InviteStaffForm}.tsx`, `tests/unit/staff-schemas.test.ts`

**Interfaces:**
- Consumes: `normalizeIdentifier`, `mapAuthError`, `checkTenantAccess`, `getSessionContext`, `requireRole`, `can` (Task 9); `change_member_role`, `set_member_active` (Task 5); clients (Task 7).
- Produces (server actions, each returns `{ ok: true } | { ok: false; error: string /* message key */ }`):
  - `signInWithPassword(tenantSlug: string, identifier: string, password: string)` — on success fetches the profile; if `checkTenantAccess !== 'ok'` → `supabase.auth.signOut()` and `{ ok:false, error:'auth.errors.wrongInstitute' }`; else `redirect('/dashboard')`.
  - `requestOtp(tenantSlug: string, identifier: string)` — `signInWithOtp({ email|phone, options: { shouldCreateUser: false } })`; always returns `{ ok: true }` for unknown accounts (no enumeration); maps rate-limit errors.
  - `verifyOtp(tenantSlug: string, identifier: string, token: string)` — `verifyOtp({ type: 'email' | 'sms' })`, then the same tenant check as password sign-in.
  - `signOut()` → `redirect('/login')`.
  - `inviteStaffSchema` (zod): `{ fullName: string 2..100, identifier: string (normalizeIdentifier ≠ invalid), role: 'admin'|'accountant'|'teacher' | 'owner' }`.
  - `inviteStaff(tenantSlug, input)` — `requireRole(tenantSlug, ['owner','admin'])`; `role: 'owner'` only when caller is owner; creates the auth user via `createAdminSupabase().auth.admin.inviteUserByEmail` (email) or `auth.admin.createUser({ phone, phone_confirm: true })` (phone); inserts `profiles` with the caller's `instituteId`; audits `member.invited` via service insert into `audit_logs`. Existing email/phone in any institute → `{ ok:false, error:'staff.errors.alreadyExists' }`.
  - `changeRole(tenantSlug, profileId, role, reason)` / `setActive(tenantSlug, profileId, active, reason)` — call the RPCs; map `forbidden`→`staff.errors.forbidden`, `last_owner`→`staff.errors.lastOwner`, `reason_required`→`staff.errors.reasonRequired`, `invalid_role`→`staff.errors.invalidRole`.
- UI: login page has two tabs (Password / OTP), single identifier field accepting email or phone, shows the tenant name and logo from `getTenant`. Staff layout calls `requireRole(params.tenant, ['owner','admin','accountant','teacher'])` and shows a top bar with institute name, user name, sign-out. Dashboard placeholder: `dashboard.welcome` = "Welcome, {name}" and role label. Staff page: table of profiles with role in (owner, admin, accountant, teacher) — name, email/phone, role, active — with role select and activate/deactivate buttons, each prompting for a reason; invite form.

- [ ] **Step 1: Write failing schema test** (`staff-schemas.test.ts`): valid `{fullName:'Asha Rao', identifier:'9876543210', role:'teacher'}` parses; `role:'student'` fails; `fullName:'A'` fails; `identifier:'abc'` fails.
- [ ] **Step 2: `npm test` — FAIL**; implement `schemas.ts`; PASS.
- [ ] **Step 3: Implement actions, pages and components.**
- [ ] **Step 4: Verify manually** at `http://alpha.localhost:3000/login` with `owner@alpha.test` from the seed: dashboard shows "Welcome, …"; staff page lists alpha staff only; change teacher → accountant with a reason succeeds; demoting the only owner shows the last-owner message. `npm run typecheck` and `npm run build` — PASS.
- [ ] **Step 5: Commit** — `git commit -am "feat: login (password + OTP), staff management"`

---

### Task 11: End-to-end tenancy and auth suite

**Files:**
- Create: `e2e/helpers.ts`, `e2e/tenancy.spec.ts`, `e2e/auth.spec.ts`

**Interfaces:**
- Consumes: seed (Task 8); everything above.
- Produces: `e2e/helpers.ts` → `login(page, slug: string, identifier: string, password = 'password123')`, `setInstituteStatus(slug: string, status: 'active'|'suspended')` (service-role client from `.env.local`; restores `active` in `afterEach`).

- [ ] **Step 1: Write the specs**

`tenancy.spec.ts`:
- `unknown subdomain shows not found` — `http://nope.localhost:3000` → text "Institute not found".
- `path spoofing on root host is 404` — `http://localhost:3000/t/alpha/dashboard` → status 404.
- `nested path cannot reach another tenant` — logged in as alpha owner, `http://alpha.localhost:3000/t/beta/dashboard` → 404.
- `suspended tenant shows suspended page and hides data` — log in as alpha owner, `setInstituteStatus('alpha','suspended')`, reload → "suspended" copy visible, staff page not rendered.
- `alpha staff list never shows beta users` — staff page contains `teacher@alpha.test` and not `teacher@beta.test`.

`auth.spec.ts`:
- `owner signs in with password` → URL `/dashboard`, "Welcome".
- `alpha user on beta subdomain is refused` — login at `beta.localhost` with `owner@alpha.test` → `auth.errors.wrongInstitute` copy; then visiting `http://beta.localhost:3000/dashboard` redirects to `/login` (no session left).
- `phone OTP sign-in` — alpha teacher, phone `9999900001`, OTP tab, code `123456` → dashboard.
- `wrong password` → "Incorrect email/phone or password."
- `teacher cannot open staff settings` — teacher → `/settings/staff` is forbidden/404.
- `sign out clears session` → `/dashboard` afterwards redirects to `/login`.

- [ ] **Step 2: Run** — `npx supabase db reset && npm run test:e2e`. Expected: all pass. Any failure is a bug in Tasks 6–10: fix it there, re-run.
- [ ] **Step 3: Full verification** — `npm run typecheck && npm test && npm run test:db && npm run test:e2e && npm run build`, all green.
- [ ] **Step 4: Commit** — `git commit -am "test(e2e): tenancy isolation and auth flows"`

---

**M1 done when:** all five commands in Task 11 Step 3 pass, and the five Review Focus lines are each covered by a passing test. Next: write `M2 Core records` plan from the roadmap.
