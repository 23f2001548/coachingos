# M2 Core Records Implementation Plan

**Goal:** Staff can add students with their guardians, create batches with a schedule, capacity and teachers, enroll and transfer students with history kept, and find any student from a register-style roster. Each student has a profile page with tabs.

**Architecture:** Same shape as M1. Tables and rules live in SQL migrations. Every write goes through a `security definer` RPC that checks the caller's role, writes the audit log and runs in one transaction (roadmap A4). Reads use RLS through `app.can_view_student`. On the app side each area has a `features/<area>/` folder (types, schemas, queries, actions, components). Every query and action has two branches:
- **Demo branch:** calls an in-memory store, `src/lib/demo/records.ts`, which copies the SQL rules exactly.
- **Supabase branch:** calls the RPC or the table.

Both branches return the same types and the same error codes.

**Tech Stack:** Next.js 16.5 App Router (Cache Components, `refresh()` from `next/cache`, `io()` before `new Date()`), Supabase (SQL, RLS, pgTAP, `pg_trgm`), next-intl, zod v4, Vitest, lucide-react, Tailwind v4 with the CSS-variable tokens in `src/app/globals.css`.

**Spec:** `docs/specs/2026-12-prd-coaching-platform.md` §6.2 and §6.3. Roadmap: `docs/plans/2026-12-05-coachingos-roadmap.md` (decisions A1–A15 and the M2 section).

> **Execution mode: no database yet (same as M1).**
> - SQL migrations, pgTAP tests and `scripts/stress-roll-numbers.ts` are written but **not run**.
> - `src/lib/supabase/database.types.ts` is hand-written to match the migrations.
> - Behavior is checked through the demo store (Vitest), `npm run typecheck`, `npx eslint src`, `npm run build`, and the browser with `DEMO_MODE=true`.

### Decisions this plan makes (change here if wrong)

- **Documents and the student photo (R2 uploads) move to a follow-up plan, M2b.** R2 keys are placeholders, and demo mode has nowhere to put files. The Documents tab shows a "coming soon" line until then. The roadmap must-test for refusing another tenant's document key moves to M2b with it.
- **Deactivate means `status = 'inactive'`.** PRD 6.2 calls this "deactivate (soft delete)". M2 adds no `deleted_at` column; the hard purge comes in M8.
- **Roll numbers reset every year.** The counter kind is `roll:{YYYY}`, where YYYY is the year of the admission date. The format is `{YYYY}-{seq}`, with seq zero-padded to 4 digits and **never truncated**: seq 12345 gives `2027-12345`.
- **Guardians are unique per institute by phone.** If a guardian with the same phone already exists, the student is linked to that guardian instead of creating a new one. This is how one guardian ends up with several children.
- **A student has 1 to 3 guardians, and exactly one of them is primary.**
- **Capacity:** `null` means unlimited. Only open enrollments count toward it.
- **Teachers see only the batches they teach.** Through those batches they also see only the students currently enrolled in them. A student outside their batches is a 404, not a 403, so the student's existence does not leak.
- **Teachers no longer see student or guardian profiles.** This tightens the M1 policy (ledger item "teachers can read all profiles").
- **All writes go through RPCs.** `authenticated` has no insert, update or delete grant on the new tables.

## Global Constraints

- Every tenant table has `institute_id uuid not null references public.institutes`, `created_at` and `updated_at` (trigger `app.set_updated_at`), with RLS enabled and at least one policy. The `000_rls_guard` test enforces this.
- Roles per PRD §4 come from `can(role, cap)` in `src/lib/auth/permissions.ts`.
  - `students.view` is granted to owner, admin and teacher. `students.edit` is granted to owner and admin.
  - Batches and enrollments are managed by owner and admin.
- RPC error contract, where the message is the code:
  - `forbidden` (SQLSTATE 42501)
  - `invalid_input` and `reason_required` (22023)
  - `not_found`, `batch_full`, `already_enrolled`, `not_enrolled`, `same_batch`, `capacity_below_enrolled`, `last_guardian` (P0001)
- Every write RPC calls `app.write_audit(action, entity_type, entity_id, before, after, reason)`.
- Phones are stored in E.164 form (`+91XXXXXXXXXX`) via `normalizeIdentifier` (`src/lib/auth/identifier.ts`).
- Dates are `YYYY-MM-DD` strings computed in `Asia/Kolkata`.
- Every user-facing string lives in `messages/en.json`, and `messages/hi.json` has the same keys (parity test `tests/unit/i18n.test.ts`).
- UI follows memory `ui-design-direction`:
  - Token classes only (`bg-surface`, `text-fg-2`, `border-line`, `bg-accent`…); `grep -rnE "zinc-|amber-|red-[0-9]|green-[0-9]" src` must stay empty.
  - Icons: lucide at 16px, stroke 1.5.
  - Statuses use `<Stamp>`; roll numbers, phones, dates and counts use `font-mono`.
  - Sentence case, no exclamation marks.
  - Tap targets are ≥ 44px on phones.
- Pages that read `new Date()` call `await io()` first (`node_modules/next/dist/docs/app/api-reference/functions/io.md`).

## Review Focus

1. **A teacher opens `/students/<id>` for a student outside their batches, or for a student of another institute.** They get a 404 page, with no name and no "forbidden" that would confirm the student exists. Pinned in Task 6 (`getStudent` returns null) and Task 4 (pgTAP `can_view_student`).
2. **A malformed id in the URL** (`/students/abc`, `/batches/1'`). Expected: a 404. A Postgres `22P02` error must never surface as a 500. Pinned in Task 2 (`idParam` schema) and used by every `[id]` page in Tasks 8–10.
3. **Search text with PostgREST or LIKE syntax** (`a,b`, `50%`, `(x)`, `*`, `\`). Expected: plain text matching; no broken filter and no match-everything. Pinned in Task 2 (`toSearchPattern`).
4. **Enrolling into a full batch, or transferring into one.** Both are refused with `batch_full` and leave the existing enrollment untouched. Deactivating a student closes their open enrollments, which frees seats. Pinned in Task 6 (demo) and Task 5 (pgTAP).
5. **Roll number past 9999, and admission near midnight IST.** Expected: `2026-10000`, never a truncated `2026-1000`. An admission at 00:30 IST on 1 Jan uses the new year. Pinned in Task 1 (`formatRollNumber`, `todayInIndia`) and Task 5 (SQL roll format).

---

### Task 1: Roll numbers, dates and batch schedules (pure)

**Files:**
- Create: `src/lib/roll-number.ts`, `src/lib/dates.ts`, `src/features/batches/schedule.ts`
- Test: `tests/unit/roll-number.test.ts`, `tests/unit/dates.test.ts`, `tests/unit/batch-schedule.test.ts`

**Interfaces:**
- Produces:
  - `formatRollNumber(year: number, seq: number): string`
  - `rollCounterKind(admissionDate: string): string`, which returns `'roll:2026'`.
  - `todayInIndia(now?: Date): string`, which returns `YYYY-MM-DD`.
  - `scheduleSchema` (zod) for `ScheduleSlot[]`, where `type ScheduleSlot = { day: 1|2|3|4|5|6|7; start: string; end: string }`. Day 1 is Monday.
  - `formatSchedule(slots: ScheduleSlot[], dayNames: readonly string[]): string`.

- [ ] **Step 1: Write the failing tests**

```ts
// roll-number.test.ts
expect(formatRollNumber(2026, 1)).toBe('2026-0001');
expect(formatRollNumber(2026, 9999)).toBe('2026-9999');
expect(formatRollNumber(2026, 10000)).toBe('2026-10000');
expect(rollCounterKind('2027-01-01')).toBe('roll:2027');
// dates.test.ts
expect(todayInIndia(new Date('2026-12-31T19:00:00Z'))).toBe('2027-01-01'); // 00:30 IST
expect(todayInIndia(new Date('2026-12-06T10:00:00Z'))).toBe('2026-12-06');
// batch-schedule.test.ts
expect(scheduleSchema.safeParse([{ day: 1, start: '16:00', end: '17:30' }]).success).toBe(true);
expect(scheduleSchema.safeParse([{ day: 8, start: '16:00', end: '17:30' }]).success).toBe(false);
expect(scheduleSchema.safeParse([{ day: 1, start: '17:30', end: '16:00' }]).success).toBe(false); // end after start
expect(scheduleSchema.safeParse([{ day: 1, start: '24:00', end: '24:30' }]).success).toBe(false);
expect(scheduleSchema.safeParse(Array(15).fill({ day: 1, start: '09:00', end: '10:00' })).success).toBe(false); // max 14 slots
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
expect(formatSchedule([{ day: 3, start: '16:00', end: '17:30' }, { day: 1, start: '16:00', end: '17:30' }], days))
  .toBe('Mon, Wed 16:00–17:30');
expect(formatSchedule([{ day: 1, start: '09:00', end: '10:00' }, { day: 6, start: '11:00', end: '13:00' }], days))
  .toBe('Mon 09:00–10:00 · Sat 11:00–13:00');
expect(formatSchedule([], days)).toBe('');
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/unit/roll-number.test.ts tests/unit/dates.test.ts tests/unit/batch-schedule.test.ts`
Expected: FAIL because the modules are not found.

- [ ] **Step 3: Implement the three modules**
  - `todayInIndia` uses `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })`.
  - `formatSchedule` sorts slots by day, then start time. It groups days that share the same time range, joins the day names with `, `, and joins the groups with ` · `.

- [ ] **Step 4: Run the tests and see them pass**

Run: same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/roll-number.ts src/lib/dates.ts src/features/batches/schedule.ts tests/unit/roll-number.test.ts tests/unit/dates.test.ts tests/unit/batch-schedule.test.ts
git commit -m "feat(records): roll number format, IST dates, batch schedule rules"
```

---

### Task 2: Input schemas, search pattern, id params, error keys (pure)

**Files:**
- Create: `src/features/students/types.ts`, `src/features/students/schemas.ts`, `src/features/batches/types.ts`, `src/features/batches/schemas.ts`, `src/lib/records-errors.ts`
- Test: `tests/unit/student-schemas.test.ts`, `tests/unit/batch-schemas.test.ts`, `tests/unit/records-errors.test.ts`

**Interfaces:**
- Consumes: `normalizeIdentifier` (M1), `scheduleSchema` and `ScheduleSlot` (Task 1).
- Produces, in `students/types.ts`:
  - `StudentStatus = 'active' | 'inactive' | 'alumni'`
  - `Gender = 'female' | 'male' | 'other'`
  - `GuardianRelation = 'mother' | 'father' | 'guardian' | 'other'`
  - `StudentListRow = { id; rollNumber; fullName; status; batchNames: string[]; primaryGuardianPhone: string | null }`
  - `StudentDetail = { id; rollNumber; fullName; dateOfBirth: string | null; gender: Gender | null; phone: string | null; address: string | null; admissionDate: string; status; guardians: GuardianLink[]; enrollments: EnrollmentRow[] }`
  - `GuardianLink = { guardianId; fullName; phone; email: string | null; relation; isPrimary }`
  - `EnrollmentRow = { id; batchId; batchName; startedOn; endedOn: string | null; endReason: 'transfer' | 'left' | 'completed' | null }`
  - `StudentFilters = { q: string; batchId: string | null; status: StudentStatus | 'all'; page: number }`
  - `PAGE_SIZE = 50`
- Produces, in `batches/types.ts`:
  - `BatchRow = { id; name; subjects: string[]; schedule: ScheduleSlot[]; capacity: number | null; enrolledCount: number; teacherNames: string[] }`
  - `BatchDetail = BatchRow & { teacherIds: string[]; roster: { studentId; rollNumber; fullName; startedOn }[] }`
- Produces, in `students/schemas.ts`:
  - `studentFieldsSchema`, `guardianInputSchema`, `newStudentSchema` (fields + `guardians` + `batchId?`), `statusChangeSchema`, `enrollSchema`, `transferSchema`, `endEnrollmentSchema`, with inferred types `StudentFieldsInput`, `GuardianInput` and `NewStudentInput` (`z.infer` of the first three).
  - `formToNewStudent(fd: FormData): unknown`, which reads `guardians.0.fullName` style names into an array and drops guardian blocks that are entirely empty.
  - `parseStudentFilters(sp: Record<string, string | string[] | undefined>): StudentFilters`
  - `toSearchPattern(q: string): string | null`
  - `idParam` (zod uuid)
- Produces, in `batches/schemas.ts`: `batchInputSchema = { name, subjects: string[], schedule, capacity: number | null, teacherIds: string[] }`, with inferred type `BatchInput`.
- Produces, in `records-errors.ts`:
  - `RecordsError = 'forbidden' | 'invalid_input' | 'reason_required' | 'not_found' | 'batch_full' | 'already_enrolled' | 'not_enrolled' | 'same_batch' | 'capacity_below_enrolled' | 'last_guardian'`
  - `recordsErrorKey(code: string | undefined): string`, which maps a code to `records.errors.<camelCase>` and anything unknown to `records.errors.generic`.

Field limits pinned here:
- `fullName`: 2–100 characters, trimmed.
- `dateOfBirth`: optional, not after today, not before 1940-01-01.
- `phone`: optional; must normalize to the `phone` type.
- `address`: up to 300 characters.
- `admissionDate`: required.
- Guardian `phone`: required, phone type. Guardian `email`: optional, valid email.
- Guardians: 1–3, exactly one with `isPrimary`.
- `reason`: 3–200 characters, trimmed.
- Batch `name`: 2–80 characters. `subjects`: 0–8 entries of 1–40 characters each, comma-separated in the form. `capacity`: an integer from 1 to 500, or empty for null. `teacherIds`: uuids.

- [ ] **Step 1: Write the failing tests**

```ts
// student-schemas.test.ts
const fd = new FormData();
fd.set('fullName', '  Aarav Sharma '); fd.set('admissionDate', '2026-06-01');
fd.set('guardians.0.fullName', 'Neha Sharma'); fd.set('guardians.0.phone', '98765 43210');
fd.set('guardians.0.relation', 'mother'); fd.set('guardians.0.isPrimary', 'on');
fd.set('guardians.1.fullName', ''); fd.set('guardians.1.phone', ''); // empty block dropped
const parsed = newStudentSchema.parse(formToNewStudent(fd));
expect(parsed.fullName).toBe('Aarav Sharma');
expect(parsed.guardians).toHaveLength(1);
expect(parsed.guardians[0].phone).toBe('+919876543210');
expect(newStudentSchema.safeParse({ ...parsed, guardians: [] }).success).toBe(false);
expect(newStudentSchema.safeParse({ ...parsed, guardians: [{ ...parsed.guardians[0], isPrimary: false }] }).success).toBe(false);
expect(newStudentSchema.safeParse({ ...parsed, dateOfBirth: '2999-01-01' }).success).toBe(false);
expect(newStudentSchema.safeParse({ ...parsed, guardians: [{ ...parsed.guardians[0], phone: 'a@b.com' }] }).success).toBe(false);

expect(parseStudentFilters({})).toEqual({ q: '', batchId: null, status: 'active', page: 1 });
expect(parseStudentFilters({ status: 'bogus', page: '-3', batchId: 'nope' })).toEqual({ q: '', batchId: null, status: 'active', page: 1 });
expect(parseStudentFilters({ q: ['x', 'y'], status: 'all', page: '2' })).toMatchObject({ q: 'x', status: 'all', page: 2 });

expect(toSearchPattern('  ')).toBeNull();
expect(toSearchPattern('Aarav')).toBe('Aarav');
expect(toSearchPattern('a,b(c)%*\\_')).toBe('a b c');   // PostgREST/LIKE syntax removed, spaces collapsed
expect(toSearchPattern('x'.repeat(200))).toHaveLength(60);  // capped

expect(idParam.safeParse('abc').success).toBe(false);
expect(idParam.safeParse('00000000-0000-4000-8000-000000000001').success).toBe(true);

// batch-schemas.test.ts
expect(batchInputSchema.parse({ name: 'JEE Physics 2027', subjects: 'Physics, ', schedule: [], capacity: '', teacherIds: [] }))
  .toEqual({ name: 'JEE Physics 2027', subjects: ['Physics'], schedule: [], capacity: null, teacherIds: [] });
expect(batchInputSchema.safeParse({ name: 'Chemistry', subjects: '', schedule: [], capacity: '0', teacherIds: [] }).success).toBe(false);

// records-errors.test.ts
expect(recordsErrorKey('batch_full')).toBe('records.errors.batchFull');
expect(recordsErrorKey('capacity_below_enrolled')).toBe('records.errors.capacityBelowEnrolled');
expect(recordsErrorKey('something else')).toBe('records.errors.generic');
expect(recordsErrorKey(undefined)).toBe('records.errors.generic');
```

- [ ] **Step 2: Run them and see them fail.** Run: `npx vitest run tests/unit/student-schemas.test.ts tests/unit/batch-schemas.test.ts tests/unit/records-errors.test.ts`. Expected: FAIL because the modules are not found.

- [ ] **Step 3: Implement the types, schemas and `recordsErrorKey`**
  - Put the `records.errors.*` keys into `messages/en.json` and `messages/hi.json`, one for each `RecordsError` plus `generic`.
  - `toSearchPattern` replaces every character in `,()%*\_:` with a space, collapses whitespace, trims, and caps the result at 60 characters.

- [ ] **Step 4: Run them and see them pass,** together with `npx vitest run tests/unit/i18n.test.ts`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/students src/features/batches src/lib/records-errors.ts messages tests/unit
git commit -m "feat(records): input schemas, filters, safe search pattern, error keys"
```

---

### Task 3: Schema migration for students, guardians, batches and enrollments

**Files:**
- Create: `supabase/migrations/20261206000700_core_records.sql`, `supabase/tests/007_records_schema.test.sql`
- Modify: `src/lib/supabase/database.types.ts`, `supabase/seed.sql`

**Interfaces:**
- Produces these enums:
  - `app.student_status` ('active', 'inactive', 'alumni')
  - `app.gender` ('female', 'male', 'other')
  - `app.guardian_relation` ('mother', 'father', 'guardian', 'other')
  - `app.enrollment_end_reason` ('transfer', 'left', 'completed')
- Produces these tables. Each has `institute_id`, timestamps and an `updated_at` trigger.
  - `students(id, roll_number text, full_name text check 2..100, date_of_birth date, gender app.gender, phone text, address text check ≤300, admission_date date not null, status app.student_status default 'active', profile_id uuid unique references profiles on delete set null)`, plus `unique (institute_id, roll_number)`.
  - `guardians(id, full_name, phone text not null, email text, profile_id uuid unique)`, plus `unique (institute_id, phone)`.
  - `student_guardians(student_id, guardian_id, relation, is_primary bool)`, with `primary key (student_id, guardian_id)` and a unique partial index `(student_id) where is_primary`.
  - `batches(id, name check 2..80, subjects text[] default '{}', schedule jsonb default '[]' check jsonb_typeof = 'array', capacity int check (capacity between 1 and 500), fee_plan_id uuid)`, plus a unique index `(institute_id, lower(name))`.
  - `batch_teachers(batch_id, profile_id, primary key (batch_id, profile_id))`.
  - `enrollments(id, student_id, batch_id, started_on date not null, ended_on date, end_reason app.enrollment_end_reason)`, with these checks: `(ended_on is null) = (end_reason is null)` and `ended_on >= started_on`. It also gets a unique partial index `(student_id, batch_id) where ended_on is null`.
- Produces these extra indexes:
  - `create extension if not exists pg_trgm with schema extensions`
  - GIN `students using gin (full_name extensions.gin_trgm_ops)`
  - btree `(institute_id, status)` on students and `(batch_id) where ended_on is null` on enrollments.
- RLS is enabled on every new table, with **no** policies in this task (Task 4 adds them). `revoke insert, update, delete … from authenticated, anon` on all six tables.

- [ ] **Step 1: Write `007_records_schema.test.sql`.** It uses pgTAP `has_table`, `has_column`, `col_is_unique` and `has_index` for every table and index above. It also adds these `throws_ok` cases, run as postgres:
  - inserting two open enrollments for the same student and batch raises unique_violation `23505`;
  - an enrollment with `ended_on` set and no `end_reason` raises `23514`;
  - a duplicate `(institute_id, roll_number)` raises `23505`;
  - two primary guardians for one student raise `23505`.
- [ ] **Step 2: Write the migration.** Each table's `institute_id` references `public.institutes (id) on delete cascade`.
- [ ] **Step 3: Extend `database.types.ts`.** Add `Row` types for the six tables and the four enums under `app`, matching the migration column for column.
- [ ] **Step 4: Extend `seed.sql`.**
  - Alpha gets three batches:
    - "JEE Physics 2027": Physics, Mon/Wed/Fri 16:00–17:30, capacity 30, teacher `teacher@alpha.test`.
    - "NEET Biology 2027": Biology, Tue/Thu 07:00–08:30, capacity 2.
    - "Class 10 Maths": Mathematics, Sat 10:00–12:00, unlimited.
  - Alpha gets 12 students, from `2026-0001` upward, with guardians. Two of them are siblings who share one guardian phone.
  - The NEET batch is full (2 of 2).
  - `student@alpha.test` is linked to student 0001 and `guardian@alpha.test` to its primary guardian.
  - Beta gets 2 students and 1 batch.
  - Seed the counters so that `app.next_counter(alpha, 'roll:2026')` returns 13 next.
- [ ] **Step 5: Static checks.** Run `npm run typecheck`. Expected: PASS. (`supabase test db` is not run; see Execution mode.)
- [ ] **Step 6: Commit** `feat(db): core records schema — students, guardians, batches, enrollments`.

---

### Task 4: Visibility (RLS) for records and tighter profile reads

**Files:**
- Create: `supabase/migrations/20261206000800_records_rls.sql`, `supabase/tests/008_student_visibility.test.sql`
- Modify: `supabase/tests/_helpers.psql`, adding `tests.create_batch(institute_slug, name, capacity, teacher_email)` and `tests.create_student(institute_slug, full_name, guardian_phone)`. Both insert directly as postgres and return the uuid.

**Interfaces:**
- Produces `app.teaches_batch(p_batch uuid) returns boolean`. It is `stable security definer`: true when `batch_teachers` has `(p_batch, auth.uid())` and the caller's current role is `teacher`.
- Produces `app.can_view_student(p_student uuid) returns boolean`, `stable security definer`. The student must belong to `app.current_institute_id()`, and one of these must hold:
  - `has_role('owner','admin','accountant')`;
  - the caller is a teacher with an open enrollment of that student in a batch they teach;
  - the caller is a student and `students.profile_id = auth.uid()`;
  - the caller is a guardian linked through `student_guardians → guardians.profile_id = auth.uid()`.
- Policies (select only; all calls are wrapped as `(select app.fn(...))` where the argument allows):
  - `students_select` uses `app.can_view_student(id)`.
  - `student_guardians_select` uses `app.can_view_student(student_id)`.
  - `guardians_select` checks `profile_id = auth.uid()` or that a `student_guardians` row exists whose student is viewable.
  - `enrollments_select` uses `app.can_view_student(student_id)`.
  - `batches_select` requires the batch's `institute_id = current` and one of: `has_role('owner','admin','accountant')`, `app.teaches_batch(id)`, or (`has_role('student','guardian')` and an open enrollment in the batch of a viewable student).
  - `batch_teachers_select` requires the batch to be visible.
- Replaces `profiles_select_institute_staff` with two policies:
  - owner, admin and accountant see every profile of their institute;
  - a teacher sees only profiles whose role is a staff role.

- [ ] **Step 1: Write `008_student_visibility.test.sql`.** It uses `tests.authenticate_as`. Each assertion uses `results_eq` / `is` on `select count(*)`:
  - The alpha owner sees all 12 alpha students and 0 beta students.
  - The alpha teacher (who teaches JEE Physics only) sees exactly the students with an open JEE enrollment. They see 0 students of NEET-only enrollments, and `can_view_student(<NEET-only student>)` is false.
  - After a teacher's student is transferred out (the enrollment is closed directly as postgres), the teacher sees one student fewer.
  - The student account sees only its own row. The guardian account sees exactly its linked children (2 for the sibling guardian).
  - The accountant sees all alpha students. The teacher sees 0 profiles with role `student` or `guardian`.
  - A suspended institute's owner sees 0 students.
  - An `insert into students` as the owner raises `42501` (no grant).
- [ ] **Step 2: Write the migration.**
- [ ] **Step 3: Commit** `feat(db): student visibility — RLS via app.can_view_student, teacher profile reads tightened`.

---

### Task 5: Write RPCs for students, guardians, batches and enrollments

**Files:**
- Create: `supabase/migrations/20261206000900_records_rpcs.sql`, `supabase/tests/009_student_rpcs.test.sql`, `supabase/tests/010_enrollment_rpcs.test.sql`, `scripts/stress-roll-numbers.ts`
- Modify: `src/lib/supabase/database.types.ts` (the `Functions` entries), `package.json` (script `stress:roll`)

**Interfaces:**
All functions are `public`, `security definer`, `set search_path = ''`, and use the error contract from Global Constraints. Each one first checks `app.has_role('owner','admin')`, and checks that every referenced row's `institute_id = app.current_institute_id()`. A row in another institute raises `not_found`, never `forbidden`, so existence does not leak.
- `create_student(p_full_name text, p_date_of_birth date, p_gender app.gender, p_phone text, p_address text, p_admission_date date, p_guardians jsonb, p_batch_id uuid default null) returns table (id uuid, roll_number text)`
  - `p_guardians` is a JSON array of `{full_name, phone, email, relation, is_primary}`; it must hold 1–3 entries with exactly one primary, else `invalid_input`.
  - A guardian whose phone matches an existing one is linked to that row as it is.
  - The roll number is `app.next_counter(inst, 'roll:' || year)`, formatted `year || '-' || case when seq < 10000 then lpad(seq::text, 4, '0') else seq::text end`.
  - If `p_batch_id` is given, the function enrolls through the same capacity rule as `enroll_student`.
  - Audit action: `student.create`.
- `update_student(p_id uuid, p_full_name text, p_date_of_birth date, p_gender app.gender, p_phone text, p_address text, p_admission_date date) returns void`. The roll number is unchanged. Audit `student.update`, with before and after values.
- `set_student_status(p_id uuid, p_status app.student_status, p_reason text) returns void`. The reason is required. On any change away from `active`, every open enrollment is closed with `ended_on = current_date at Asia/Kolkata` and `end_reason = 'left'` (for inactive) or `'completed'` (for alumni). Audit `student.status`.
- `link_guardian(p_student uuid, p_full_name text, p_phone text, p_email text, p_relation app.guardian_relation, p_is_primary boolean) returns uuid`. A student may have at most 3 guardians, else `invalid_input`. When `p_is_primary` is true, the previous primary is cleared in the same transaction.
- `unlink_guardian(p_student uuid, p_guardian uuid) returns void`. Removing the last guardian raises `last_guardian`. Removing the primary makes the oldest remaining link primary.
- `save_batch(p_id uuid, p_name text, p_subjects text[], p_schedule jsonb, p_capacity int, p_teacher_ids uuid[]) returns uuid`.
  - `p_id` null means insert.
  - Each teacher id must be an active profile with role `teacher` in the same institute, else `invalid_input`.
  - A capacity lower than the number of open enrollments raises `capacity_below_enrolled`.
  - `batch_teachers` is replaced as a set.
  - Audit `batch.save`.
- `enroll_student(p_student uuid, p_batch uuid, p_started_on date) returns uuid`.
  - The function locks the batch with `select … for update`.
  - A student whose status is not active raises `invalid_input`.
  - An existing open enrollment raises `already_enrolled`.
  - If the open count is already ≥ capacity, it raises `batch_full`.
  - Audit `enrollment.enroll`.
- `transfer_student(p_student uuid, p_from_batch uuid, p_to_batch uuid, p_on date) returns uuid`.
  - Transferring from a batch to itself raises `same_batch`.
  - With no open enrollment in the source batch, it raises `not_enrolled`.
  - A date before the open enrollment's start raises `invalid_input`.
  - It locks the target batch and applies `already_enrolled` and `batch_full` as above.
  - It closes the old enrollment (`ended_on = p_on`, `'transfer'`) and opens the new one in the same transaction.
  - Audit `enrollment.transfer`.
- `end_enrollment(p_student uuid, p_batch uuid, p_on date, p_reason app.enrollment_end_reason) returns void`. `p_reason` may not be `'transfer'`, else `invalid_input`. Audit `enrollment.end`.
- `grant execute … to authenticated` on all of these. `revoke … from public, anon`.

- [ ] **Step 1: Write `009_student_rpcs.test.sql`.**
  - As the alpha owner, `create_student` returns `2026-0013`, and a second call returns `2026-0014`.
  - After `update institute_counters set next_value = 10000`, the next roll is `2026-10000`.
  - A sibling created with an existing guardian phone gives `count(*) from guardians` +0 and `student_guardians` +1.
  - Zero guardians, or two primaries, raise `invalid_input`.
  - As the teacher, calling it raises `forbidden`.
  - As the alpha owner, `update_student` on a beta student id raises `not_found`.
  - `set_student_status` with a blank reason raises `reason_required`. Setting `inactive` closes all open enrollments with `left`.
  - `unlink_guardian` on the only guardian raises `last_guardian`.
  - Each successful call adds exactly one `audit_logs` row with the matching action.
- [ ] **Step 2: Write `010_enrollment_rpcs.test.sql`.**
  - Enrolling into NEET (2 of 2) raises `batch_full`, and so does transferring into NEET.
  - After `set_student_status(<a NEET student>, 'inactive')`, enrolling into NEET succeeds.
  - Enrolling twice raises `already_enrolled`.
  - A transfer JEE→Maths leaves exactly one closed JEE row (`end_reason = 'transfer'`, `ended_on = p_on`) and one open Maths row with `started_on = p_on`.
  - Transferring from a batch to itself raises `same_batch`. Transferring from a batch the student is not in raises `not_enrolled`.
  - `save_batch` with capacity 1 on a batch holding 2 raises `capacity_below_enrolled`.
  - A teacher id from beta raises `invalid_input`.
  - `end_enrollment` with `'transfer'` raises `invalid_input`.
- [ ] **Step 3: Write the migration.**
- [ ] **Step 4: Write `scripts/stress-roll-numbers.ts`** and add the npm script `stress:roll` (`tsx --env-file=.env.local scripts/stress-roll-numbers.ts`).
  - It signs in as `owner@alpha.test` with the anon client and fires 20 `create_student` calls in parallel with `Promise.all`.
  - It asserts 20 distinct roll numbers with no gaps and exits 1 otherwise.
  - This is the roadmap must-test "duplicate roll impossible under 20 parallel inserts". It runs once a database exists.
- [ ] **Step 5: Add the RPC signatures to `database.types.ts`.** Run `npm run typecheck`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(db): record RPCs — students, guardians, batches, enroll/transfer with capacity lock`.

---

### Task 6: In-memory records for demo mode

**Files:**
- Create: `src/lib/demo/records.ts`, `src/lib/demo/records-seed.ts`
- Modify: `src/lib/demo/server.ts` (add a `demoRecords()` singleton on `globalThis`, built from `demoStore()` users)
- Test: `tests/unit/demo-records.test.ts`

**Interfaces:**
- Consumes the types from Task 2, `formatRollNumber` and `rollCounterKind` from Task 1, and `DemoUser` from `store.ts`.
- Produces `type Viewer = { userId: string; role: Role; slug: string }`.
- Produces `createDemoRecords(users: DemoUser[], today: () => string)`, which returns:
  - `listStudents(v: Viewer, f: StudentFilters): { rows: StudentListRow[]; total: number }`
  - `getStudent(v: Viewer, id: string): StudentDetail | null`
  - `createStudent(v: Viewer, input: NewStudentInput): { id: string; rollNumber: string } | RecordsError`
  - `updateStudent(v: Viewer, id: string, input: StudentFieldsInput): RecordsError | null`
  - `setStudentStatus(v: Viewer, id: string, status: StudentStatus, reason: string): RecordsError | null`
  - `linkGuardian(v: Viewer, studentId: string, input: GuardianInput): RecordsError | null`
  - `unlinkGuardian(v: Viewer, studentId: string, guardianId: string): RecordsError | null`
  - `listBatches(v: Viewer): BatchRow[]`
  - `getBatch(v: Viewer, id: string): BatchDetail | null`
  - `saveBatch(v: Viewer, id: string | null, input: BatchInput): { id: string } | RecordsError`
  - `enroll(v: Viewer, studentId: string, batchId: string, on: string): RecordsError | null`
  - `transfer(v: Viewer, studentId: string, fromBatchId: string, toBatchId: string, on: string): RecordsError | null`
  - `endEnrollment(v: Viewer, studentId: string, batchId: string, on: string, reason: 'left' | 'completed'): RecordsError | null`
  - `counts(v: Viewer): { activeStudents: number; batches: number }`
  - `teachers(slug: string): { id: string; fullName: string }[]`
- The seed in `records-seed.ts` holds the same institutes, batches, students and links as Task 3's `seed.sql`. Ids are deterministic uuids `00000000-0000-4000-8000-0000000000NN`, so that `idParam` accepts them. Student names are plausible Indian names. The 12 alpha students have guardian phones `+9198xxxxxxxx`.
- Every rule copies Task 4/5 exactly:
  - visibility, so `listStudents` and `getStudent` filter by `canView`;
  - role checks;
  - cross-tenant ids, which return `not_found`;
  - capacity, and closing enrollments on deactivation;
  - guardian dedup by phone;
  - the last-guardian rule;
  - roll counter per `slug + rollCounterKind`.
- The text filter is case-insensitive and matches `fullName` (contains) or `rollNumber` (starts with), after `toSearchPattern`.

- [ ] **Step 1: Write the failing tests** (`const r = createDemoRecords(seedUsers, () => '2026-12-06')`; viewers are built from the seeded demo users)

```ts
expect(r.listStudents(owner, { q: '', batchId: null, status: 'all', page: 1 }).total).toBe(12);
expect(r.listStudents(betaOwner, ALL).rows.every((s) => !alphaIds.has(s.id))).toBe(true);
expect(r.listStudents(teacher, ALL).rows.map((s) => s.id).sort()).toEqual(jeeStudentIds.sort());
expect(r.getStudent(teacher, neetOnlyStudentId)).toBeNull();
expect(r.getStudent(owner, 'not-a-real-id')).toBeNull();
expect(r.getStudent(betaOwner, alphaStudentId)).toBeNull();

const created = r.createStudent(owner, newStudent({ guardianPhone: existingSiblingPhone }));
expect(created).toEqual({ id: expect.any(String), rollNumber: '2026-0013' });
expect(r.getStudent(owner, (created as { id: string }).id)!.guardians[0].guardianId).toBe(existingSiblingGuardianId);
expect(r.createStudent(teacher, newStudent())).toBe('forbidden');

expect(r.enroll(owner, someStudentId, neetBatchId, '2026-12-06')).toBe('batch_full');
expect(r.transfer(owner, jeeStudentId, jeeBatchId, neetBatchId, '2026-12-06')).toBe('batch_full');
expect(r.setStudentStatus(owner, neetStudentId, 'inactive', 'Left the city')).toBeNull();
expect(r.enroll(owner, someStudentId, neetBatchId, '2026-12-06')).toBeNull();          // seat freed
expect(r.enroll(owner, someStudentId, neetBatchId, '2026-12-06')).toBe('already_enrolled');

expect(r.transfer(owner, jeeStudentId, jeeBatchId, mathsBatchId, '2026-12-06')).toBeNull();
const history = r.getStudent(owner, jeeStudentId)!.enrollments;
expect(history.find((e) => e.batchId === jeeBatchId)).toMatchObject({ endedOn: '2026-12-06', endReason: 'transfer' });
expect(history.find((e) => e.batchId === mathsBatchId)).toMatchObject({ startedOn: '2026-12-06', endedOn: null });
expect(r.transfer(owner, jeeStudentId, mathsBatchId, mathsBatchId, '2026-12-06')).toBe('same_batch');

expect(r.setStudentStatus(owner, jeeStudentId, 'alumni', ' ')).toBe('reason_required');
expect(r.unlinkGuardian(owner, onlyGuardianStudentId, itsGuardianId)).toBe('last_guardian');
expect(r.saveBatch(owner, neetBatchId, { ...neetInput, capacity: 1 })).toBe('capacity_below_enrolled');
expect(r.listBatches(teacher).map((b) => b.id)).toEqual([jeeBatchId]);
expect(r.counts(teacher)).toEqual({ activeStudents: jeeStudentIds.length, batches: 1 });
expect(r.listStudents(owner, { ...ALL, q: 'a,b%(' }).total).toBe(0); // no crash, no match-all
```

- [ ] **Step 2: Run and see it fail.** Run: `npx vitest run tests/unit/demo-records.test.ts`. Expected: FAIL because the module is not found.
- [ ] **Step 3: Implement `records-seed.ts`, then `records.ts`, then wire `demoRecords()` into `server.ts`.**
- [ ] **Step 4: Run and see it pass,** then run the whole suite: `npx vitest run`. Expected: all PASS.
- [ ] **Step 5: Commit** `feat(demo): in-memory students, guardians, batches and enrollments mirroring the SQL rules`.

---

### Task 7: Queries and server actions (demo and Supabase branches)

**Files:**
- Create: `src/features/students/queries.ts`, `src/features/students/actions.ts`, `src/features/batches/queries.ts`, `src/features/batches/actions.ts`, `src/lib/auth/viewer.ts`
- Test: `tests/unit/viewer.test.ts`

**Interfaces:**
- Produces `toViewer(session: SessionContext, slug: string): Viewer`, a pure function in `src/lib/auth/viewer.ts`.
- Produces the queries (all `server-only`). Each one calls `requireRole(slug, …)` itself.
  - `listStudents(slug, filters): Promise<{ rows: StudentListRow[]; total: number }>`
    - Supabase branch: `from('students').select('id, roll_number, full_name, status, enrollments(batch_id, ended_on, batches(name)), student_guardians(is_primary, guardians(phone))', { count: 'exact' })`.
    - For a pattern `p`, it adds `.or('full_name.ilike.%p%,roll_number.ilike.p%')`.
    - For a batch filter it uses `enrollments!inner` with `.eq('enrollments.batch_id', id).is('enrollments.ended_on', null)`.
    - Unless the status is `all`, it adds `.eq('status', status)`.
    - It ends with `.order('roll_number').range((page-1)*50, page*50-1)`.
  - `getStudent(slug, id): Promise<StudentDetail | null>`. A row hidden by RLS comes back as null.
  - `listBatches(slug): Promise<BatchRow[]>`, `getBatch(slug, id): Promise<BatchDetail | null>`, `listTeachers(slug)`, `recordCounts(slug): Promise<{ activeStudents: number; batches: number }>`.
- Produces the actions (`'use server'`). Each one has the signature `(prev: ActionResult, fd: FormData) => Promise<ActionResult>`, parses with Task 2's schemas, calls the demo store or `supabase.rpc`, and maps errors with `recordsErrorKey(error.message)`. On success it calls `refresh()`; the create actions also `redirect()`.
  - `createStudent`: redirects to `/students/{id}`.
  - `updateStudent`: redirects to `/students/{id}`.
  - `changeStudentStatus`, `linkGuardian`, `unlinkGuardian`, `enrollStudent`, `transferStudent`, `endEnrollment`.
  - `saveBatch`: a new batch redirects to `/batches/{id}`.
- Gates: student and batch writes require `students.edit`; reads require `students.view`. An action that fails `can()` returns `{ ok: false, error: 'records.errors.forbidden' }`.

- [ ] **Step 1: Write the failing test.**

```ts
expect(toViewer({ userId: 'u', instituteId: 'i', role: 'teacher', fullName: 'T' }, 'alpha')).toEqual({ userId: 'u', role: 'teacher', slug: 'alpha' });
```

- [ ] **Step 2: Run it and see it fail** (`npx vitest run tests/unit/viewer.test.ts`). **Step 3: Implement `toViewer`,** then the queries and actions. **Step 4: Run it and see it pass.**
- [ ] **Step 5: Run `npm run typecheck` and `npx eslint src`.** Expected: PASS.
- [ ] **Step 6: Commit** `feat(records): queries and server actions for students and batches`.

---

### Task 8: Navigation and batch screens

**Files:**
- Modify: `src/components/shell/nav-links.tsx` (icons `students: GraduationCap` and `batches: CalendarRange`), `src/app/t/[tenant]/(staff)/layout.tsx` (show the items when `can(role, 'students.view')`), `messages/en.json`, `messages/hi.json`
- Create:
  - `src/app/t/[tenant]/(staff)/batches/page.tsx`
  - `src/app/t/[tenant]/(staff)/batches/new/page.tsx`
  - `src/app/t/[tenant]/(staff)/batches/[id]/page.tsx`
  - `src/features/batches/components/batch-form.tsx`
  - `src/features/batches/components/schedule-editor.tsx`

**Screens** (copy goes in `batches.*` and `nav.*` keys):
- **`/batches`**
  - `PageHeader`: title "Batches", meta "{count} batches", and a "New batch" primary button when the caller has `students.edit`.
  - One row per batch in a `rounded-card` list:
    - the name (15px medium) and subjects (fg-3);
    - the schedule via `formatSchedule` (mono, fg-2);
    - teacher names;
    - seats in mono, e.g. `18 / 30` (`18` alone when unlimited);
    - `<Stamp tone="accent">Full</Stamp>` when the batch is at capacity.
  - Empty state: "No batches yet", plus the button.
- **`/batches/new` and the edit section of `/batches/[id]`** use `BatchForm`:
  - name, subjects (comma-separated), capacity (empty means unlimited), teacher checkboxes from `listTeachers`;
  - `ScheduleEditor`, a client component: rows of day select plus start and end `<input type="time">`, with "Add time" and remove-row buttons, serialized to a hidden `schedule` JSON input.
- **`/batches/[id]`**
  - The id is validated with `idParam`, else `notFound()`. A null from `getBatch` also leads to `notFound()`.
  - Header: name, with meta of schedule and seats.
  - A roster table: roll (mono), name linking to the student, "Since" date (mono).
  - The edit form sits inside a `<details>` "Edit batch" for managers only.

- [ ] **Step 1: Build the screens.** All text goes through `t()`, and both catalogues get the same keys.
- [ ] **Step 2: Verify.**
  - Run `npx vitest run tests/unit/i18n.test.ts`, `npm run typecheck` and `npx eslint src`. Expected: PASS.
  - In the browser (`alpha.localhost:3000`, demo), as the owner: create the batch "Foundation Chemistry", Mon 15:00–16:00, capacity 20. It appears in the list.
  - As `teacher@alpha.test`, the list shows only "JEE Physics 2027".
  - `/batches/abc` shows the 404 page.
- [ ] **Step 3: Commit** `feat(ui): batches list, create and detail`.

---

### Task 9: Student roster and new-student form

**Files:**
- Create: `src/app/t/[tenant]/(staff)/students/page.tsx`, `src/app/t/[tenant]/(staff)/students/new/page.tsx`, `src/features/students/components/roster-filters.tsx`, `src/features/students/components/student-form.tsx`
- Modify: `messages/en.json`, `messages/hi.json`

**Screens** (copy goes in `students.*` keys):
- **`/students`, the register moment**
  - `PageHeader`: title "Students", meta "{total} students", and "Add student" for managers.
  - The filters are a plain `GET` form, so they work without JS and the URL carries the state: search input (label "Search by name or roll number"), batch select, status select (Active, Inactive, Alumni, All).
  - The table looks like a ruled register: hairline rows 44px tall. The columns are:
    - Roll (mono, fg-2, fixed 112px)
    - Name (links to the profile)
    - Batches (fg-2, comma-separated)
    - Guardian phone (mono)
    - Status `<Stamp>` (active is positive, inactive and alumni are muted)
  - On phones each row collapses to two lines: name and stamp, then roll · batches.
  - Pagination shows "Previous" and "Next" links plus "{from}–{to} of {total}" in mono, and is hidden when there is only one page.
  - Empty states:
    - no students at all: "No students yet" plus "Add student";
    - no match: "No students match these filters" plus "Clear filters".
- **`/students/new`**, using `StudentForm`, sectioned in one `rounded-card`:
  - "Student": full name, date of birth, gender, phone, address, admission date (default `todayInIndia()`, after `await io()`).
  - "Guardian": name, phone, relation, email, with "Primary" checked and hidden for the first block.
  - "Second guardian (optional)" in a `<details>`.
  - "First batch (optional)" as a select.
  - Errors show next to the submit button via `FormMessage`, and the entered values are kept from `state.values`.

- [ ] **Step 1: Build the screens.**
- [ ] **Step 2: Verify.**
  - Run the i18n test, typecheck and lint. Expected: PASS.
  - In the browser as the owner:
    - Searching `0003` shows the student `2026-0003`.
    - Searching `a,b%(` shows "No students match these filters" and no error overlay.
    - Choosing the batch filter "NEET Biology 2027" shows 2 rows.
    - Adding "Ishaan Verma" with a new guardian lands on the profile with roll `2026-0013`.
  - As the teacher, the roster shows only JEE students and no "Add student" button.
- [ ] **Step 3: Commit** `feat(ui): student roster with search and filters, add-student form`.

---

### Task 10: Student profile with tabs, editing and enrollments

**Files:**
- Create:
  - `src/app/t/[tenant]/(staff)/students/[id]/page.tsx`
  - `src/app/t/[tenant]/(staff)/students/[id]/edit/page.tsx`
  - `src/features/students/components/profile-tabs.tsx`
  - `src/features/students/components/enrollment-actions.tsx`
  - `src/features/students/components/guardian-actions.tsx`
  - `src/features/students/components/status-action.tsx`
- Modify: `messages/en.json`, `messages/hi.json`

**Screens:**
- **`/students/[id]`**
  - The id is checked with `idParam`, and a null from `getStudent` gives `notFound()`.
  - Header: full name, roll (mono) · admission date in the meta line, status `<Stamp>`, and "Edit" (secondary) for managers.
  - Tabs are links to `?tab=overview|attendance|fees|exams|documents`, styled like the login segmented control. An unknown tab falls back to overview.
  - **Overview** has three blocks:
    - Details: a `<dl>` of date of birth, gender, phone (mono) and address. Missing values show as "—".
    - Guardians: name, relation, phone (mono), a "Primary" muted stamp, and an "Add guardian" disclosure. Removing a guardian is a small quiet button.
    - Batches: current enrollments, each with "Transfer" and "End" disclosures; a target batch select and a date (default today) inside them. Under these sits a "History" list of closed enrollments with dates in mono and the reason in fg-3.
    - Managers also get "Enroll in batch" and a "Change status" disclosure (status select plus required reason).
  - **Attendance, Fees, Exams and Documents** show one quiet line each (`students.tabs.later.*`). For example: "Attendance appears here once batches start marking it", "Fees appear here once fee plans are set up", "Exam results appear here once exams are published", "Documents can be uploaded in the next update".
- **`/students/[id]/edit`** uses `StudentForm` in edit mode: student fields only, prefilled, and saving returns to the profile. Managers only; other roles get `forbidden()`.

- [ ] **Step 1: Build the screens.**
- [ ] **Step 2: Verify in the browser as the owner.**
  - Transfer a JEE student to Class 10 Maths. Their history shows "JEE Physics 2027 · until 2026-12-06 · Transfer".
  - Enroll someone into the full NEET batch. It shows "This batch is full".
  - Set a NEET student to Inactive with a reason. Their NEET enrollment moves to history, and enrolling into NEET now works.
  - Removing the only guardian shows "A student needs at least one guardian".
  - As the teacher, the URL of a NEET-only student shows the 404 page.
  - Run the i18n test, typecheck and lint. Expected: PASS.
- [ ] **Step 3: Commit** `feat(ui): student profile with tabs, guardians, enroll/transfer/end, status`.

---

### Task 11: Dashboard figures, full verification, ledger

**Files:**
- Modify: `src/app/t/[tenant]/(staff)/dashboard/page.tsx`, `messages/en.json`, `messages/hi.json`, `docs/plans/2026-12-05-coachingos-roadmap.md` (mark M2 done except documents, add an M2b line)

- [ ] **Step 1: Dashboard.** Anyone with `students.view` gets two cards from `recordCounts`: "Active students" and "Batches". For teachers these are their own (RLS or the demo filter does this). Managers keep the three staff cards after them. All cards stay in one `grid-cols-2 lg:grid-cols-4` grid.
- [ ] **Step 2: Full checks.**
  - `npm run typecheck`, `npx vitest run`, `npx eslint src` and `npx next build`. Expected: all PASS, and the build lists `/t/[tenant]/students`, `/students/[id]` and `/batches` routes.
  - `grep -rnE "zinc-|amber-|red-[0-9]|green-[0-9]|font-bold|font-semibold" src` prints nothing.
- [ ] **Step 3: Browser pass.** Use a 1280×800 viewport and the 375 mobile preset, at least once each.
  - Screens: dashboard, roster, profile, batches, and the mobile menu.
  - Check: no horizontal scroll at 375, no dev-overlay errors, and the console is free of `MISSING_MESSAGE`.
- [ ] **Step 4: Commit** `feat: M2 dashboard figures; roadmap updated`.

---

## Not in this plan

- Documents and the photo upload to R2 (M2b).
- Choosing a fee plan for a batch. `batches.fee_plan_id` exists (nullable, no FK) and gets its FK and form field in M3.
- CSV import (M8).
- The fee-status filter (M3).
- Portal pages for students and guardians (later milestone). The RLS rules for them are already written and tested in Task 4.
