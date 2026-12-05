# CoachingOS Roadmap & Architecture

> Master plan. Each milestone below gets its own detailed task-level plan in
> `docs/plans/` written when the previous milestone has landed, so
> its Interfaces blocks can cite real code. Milestone 1 is already detailed in
> `2026-12-05-m1-foundation.md`.

**Spec:** `docs/specs/2026-12-prd-coaching-platform.md`

**Stack (fixed by user):** Next.js (App Router) + TypeScript · Supabase (Postgres, Auth, RLS, pg_cron) · Cloudflare R2 for file storage.

---

## 1. Architecture decisions

| # | Decision | Why |
|---|----------|-----|
| A1 | **Supabase Auth** replaces Auth.js/Clerk from the PRD. Email+password, email OTP, phone OTP. Self sign-up disabled (`shouldCreateUser: false`); users are created only by staff or the platform owner. | One identity store that RLS can read directly through `auth.uid()`. |
| A2 | **No Prisma.** Schema lives in SQL migrations under `supabase/migrations/`; app uses `@supabase/supabase-js` + `@supabase/ssr` with generated types (`src/lib/supabase/database.types.ts`). | Prisma bypasses RLS (connects as table owner). Supabase clients go through PostgREST as the `authenticated` role, so RLS is always on. |
| A3 | **Tenant context is read from `profiles`, not JWT claims.** `app.current_institute_id()` / `app.current_role()` are `security definer stable` SQL functions that look up `profiles` by `auth.uid()` and return NULL when the profile is inactive or the institute is suspended. Policies call them wrapped in `(select …)` so Postgres evaluates once per statement. | Role changes, deactivation and suspension take effect immediately; no stale-token window. |
| A4 | **Business rules that touch money, attendance edits, roles and audit live in SQL functions** (`public.record_payment`, `public.change_member_role`, …) called via `supabase.rpc`. Server actions are thin: validate input (zod), call RPC, map errors. | One transaction per operation; rules hold even if a future client skips the app layer; pgTAP can test them directly. |
| A5 | **Subdomain routing:** `{slug}.ROOT` → internal rewrite to `/t/{slug}/…`; `admin.ROOT` → `/platform/…`; bare `ROOT` and `www` → marketing. Direct requests to `/t/*` or `/platform/*` paths are 404. Local dev uses `*.localhost:3000`. | Matches PRD 6.1; `*.localhost` resolves to loopback in Chromium so no hosts-file edits. |
| A6 | **Separate logins for students and guardians** (resolves PRD open question 4). A guardian profile links to 1..n students via `student_guardians`. | Parents and children see different things; one guardian may have several children. |
| A7 | **Files in Cloudflare R2**, private bucket, S3 API (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`). Object key = `{institute_id}/{kind}/{uuid}.{ext}`. The server authorizes, then issues presigned PUT (upload, 5 min) / GET (download, 5 min) URLs. A `documents` row is the source of truth; the key is never accepted from the client for downloads. | PRD 7 "signed URLs for private files"; the tenant prefix gives a second check against cross-tenant reads. |
| A8 | **Money = `bigint` paise.** Shared TS helper `src/lib/money.ts` (`formatINR(paise: number): string`, `parseRupees(input: string): number \| null`). | PRD 6.5. |
| A9 | **Sequential numbers** (roll numbers, receipt numbers) come from `institute_counters(institute_id, kind, next_value)` incremented by `app.next_counter(institute_id, kind)` with `UPDATE … RETURNING` (row lock → no gaps, no duplicates under concurrency). | PRD 6.2, 6.5. |
| A10 | **Scheduled work:** Supabase `pg_cron` + `pg_net` calls `POST /api/cron/{job}` every 15 minutes with header `x-cron-secret: $CRON_SECRET`. Each job is idempotent through unique keys in `notifications`. | Host-agnostic; no extra queue vendor in v1. |
| A11 | **PDFs** with `@react-pdf/renderer` in Node route handlers (receipts, admit cards). QR codes with `qrcode`. | Runs in serverless Node without a headless browser. |
| A12 | **Email** via Resend. SMS/WhatsApp behind a `MessageChannel` interface with a no-op adapter until a provider is picked. | PRD 6.6; provider is an open question. |
| A13 | **i18n** via `next-intl` without locale routing (locale in cookie, default `en`, `hi` catalogue present from day one). | PRD 7 "English plus Hindi ready". |
| A14 | **Testing:** pgTAP (`npx supabase test db`) for schema, RLS and RPCs; Vitest for pure TS; Playwright for end-to-end flows against local Supabase + `next dev`. | RLS is the main risk (PRD 12); it gets tested in the database itself. |
| A15 | **Hosting assumption:** Vercel for Next.js (wildcard domain `*.ROOT`), Supabase Cloud (Mumbai region `ap-south-1`), R2. Nothing in the code depends on Vercel. | Change only the deploy docs if the host differs. |

### Assumptions on PRD open questions (change here if wrong)

- Market: India only, currency INR, timezone default `Asia/Kolkata` (stored per institute).
- Languages at launch: English UI; Hindi catalogue scaffolded, translated during M9.
- Multiple branches per account: **no** in v1 (one institute = one tenant).
- Attendance: manual marking only.
- Data retention after a student leaves: soft-delete; hard purge on request through the export/delete tool (M8).
- Messaging: email first; SMS/WhatsApp adapter slot ready.

## 2. Repository layout

```
src/
  proxy.ts                      # Next ≥16 (middleware.ts on 15): host → rewrite, session refresh
  app/
    (marketing)/page.tsx
    t/[tenant]/
      layout.tsx                # loads tenant; 404 / suspended page
      login/page.tsx
      (staff)/…                 # dashboard, students, batches, fees, attendance, notices, exams, settings
      (portal)/…                # student & guardian views
    platform/…                  # super admin panel
    api/cron/[job]/route.ts
    api/pdf/…                   # receipts, admit cards
  features/<area>/              # actions.ts, queries.ts, schemas.ts, components/ — per PRD module
  lib/
    supabase/{server,client,admin}.ts, database.types.ts
    tenant/host.ts
    auth/{permissions,session,identifier,errors}.ts
    money.ts, storage/r2.ts, i18n/
supabase/
  config.toml, migrations/, tests/*.test.sql, tests/_helpers.psql, seed.sql
tests/unit/                     # Vitest
e2e/                            # Playwright
scripts/                        # bootstrap CLIs (tsx)
```

## 3. Data model (all milestones)

Every tenant table: `id uuid pk default gen_random_uuid()`, `institute_id uuid not null references institutes`, `created_at`, `updated_at` (trigger), `deleted_at` where soft-delete applies, RLS enabled. A pgTAP guard test (M1) fails the build if any `public` table lacks RLS or a table with `institute_id` has no policy.

| Milestone | Tables |
|---|---|
| M1 | `plans`, `institutes`, `institute_settings`, `profiles`, `audit_logs`, `institute_counters` |
| M2 | `students`, `guardians`, `student_guardians`, `batches`, `batch_teachers`, `enrollments`, `documents` |
| M3 | `fee_plans`, `fee_plan_heads`, `fee_plan_installments`, `fee_installments`, `payments`, `payment_allocations`, `receipts` |
| M4 | `attendance` (unique `institute_id, batch_id, student_id, date`) |
| M5 | `notices`, `notice_audiences`, `notice_reads`, `exams`, `exam_subjects` |
| M6 | `admit_card_templates`, `admit_cards` |
| M7 | `message_templates`, `reminder_rules`, `notifications` |
| M8 | `impersonation_sessions`, `import_jobs`, `import_rows` |

## 4. Milestones

Each line is one future plan. **Key decisions** are binding on that plan; **Must-test** lists the risks its tests have to pin.

### M1 Foundation — detailed in `2026-12-05-m1-foundation.md`
Scaffold, Supabase schema for tenancy, RLS + isolation tests, audit log, host routing, auth (password + OTP), role matrix, staff management, seed, e2e tenancy suite.

### M2 Core records (PRD 6.2, 6.3) — done except documents; detailed in `2026-12-06-m2-core-records.md`
- Students: roll number from `app.next_counter(institute, 'roll')`, formatted `{YYYY}-{0000}`; status `active | inactive | alumni`; soft delete.
- Guardians + `student_guardians` (relation, is_primary). Guardian and student logins are optional profile links (`students.profile_id`, `guardians.profile_id`).
- Batches with schedule JSON (`[{day: 1-7, start: 'HH:MM', end: 'HH:MM'}]`), capacity, `fee_plan_id` (nullable until M3), teachers via `batch_teachers`.
- Enrollments keep history: transfer = close old (`ended_on`, `end_reason='transfer'`) + open new, in one RPC `public.transfer_student`.
- RLS visibility helper `app.can_view_student(student_id)`: owner/admin/accountant all; teacher only students in their batches; student self; guardian linked children.
- Documents → R2 (A7). Photo resized client-side to ≤ 512 px before upload.
- Search: `pg_trgm` GIN index on `students.full_name`; filters by roll, batch, status (fee status added in M3).
- Profile page tabs: Overview, Attendance, Fees, Exams, Documents (later tabs show "coming soon" until their milestone).
- **Must-test:** teacher cannot read a student outside their batches; capacity full → enroll rejected; duplicate roll impossible under 20 parallel inserts; download of another tenant's document key is refused.

### M2b Documents & photo (PRD 6.2)
- Student documents and photo to R2 (A7), photo resized client-side to ≤ 512 px; the Documents tab replaces its placeholder line.
- **Must-test:** download of another tenant's document key is refused; a teacher cannot fetch documents of a student outside their batches.

### M3 Fees & receipts (PRD 6.5)
- Fee plan → heads + installment template (`offset_days` or fixed `due_on`). Enrollment generates `fee_installments`; per-student edits record `discount_paise` + `discount_reason` (required when > 0).
- `public.record_payment(student_id, amount_paise, mode, reference, paid_on, remarks)` allocates oldest-due-first across installments, creates `receipts` row with `app.next_counter(institute, 'receipt')`, returns receipt id. Amount above total outstanding is **rejected** in v1.
- Payments are never deleted: `public.cancel_payment(id, reason)` reverses allocations; `public.edit_payment(id, patch, reason)` allows mode/reference/date/remarks only; amount changes = cancel + re-record. Both audited.
- Installment status derived in view `fee_installment_status` (`paid | partial | due | overdue`), ledger view `student_fee_ledger`.
- Receipt PDF at `/api/pdf/receipts/[id]`; shareable link uses a signed, expiring token.
- Reports (SQL views + CSV export): daily collection, outstanding by batch, overdue list, collection by mode.
- **Must-test:** ₹0 / negative / non-integer amounts rejected; partial payment across 3 installments allocates exactly; concurrent payments never share a receipt number; cancelled payment restores dues; accountant can record, teacher cannot read any fee table.

### M4 Attendance (PRD 6.4)
- `public.save_attendance(batch_id, date, entries jsonb)` bulk upsert in one call (target < 1 s for 100 students). Default status `present` handled client-side.
- Edits older than `institute_settings.attendance_edit_window_days` rejected for teachers, allowed for owner/admin; every edit of an existing row is audited.
- Student/guardian calendar + monthly %; reports batch-wise, student-wise, low-attendance (`< institute_settings.low_attendance_threshold`).
- Absent-notification hook enqueues into `notifications` (delivered by M7).
- **Must-test:** future date rejected; teacher of batch X cannot mark batch Y; save is idempotent; marking on a date the student was not enrolled is rejected.

### M5 Notices & exams (PRD 6.7)
- Notices with audience rows (`all | batch | student`), pinned, `expires_at`, attachments in R2; unread via `notice_reads`.
- Exams with per-subject date/time/venue/max marks; calendar + list views; optional auto-notice on publish.
- **Must-test:** expired notices hidden; student never sees a notice targeted at another batch; teacher posts only to own batches.

### M6 Admit cards (PRD 6.8)
- Template per institute (logo, header, instructions, signature image).
- `admit_cards` with `verify_token` (random 128-bit, base64url); QR → `https://{slug}.ROOT/verify/{token}` public page showing name, roll, exam, status only.
- Single and bulk PDF (one file per batch). Overdue-fee block rule with admin override (audited). Students download only after `published_at`.
- **Must-test:** unpublished card not downloadable; blocked student needs override; verify page leaks no phone/address.

### M7 Reminders & notifications (PRD 6.6)
- `reminder_rules` per institute (before-due N days, on-due, overdue every N days, absent alert), each can be disabled.
- `message_templates` with `{{student_name}} {{amount}} {{due_date}} {{institute_name}}`; unknown variables rejected at save.
- Cron job (A10) computes due reminders and inserts into `notifications` with unique `dedupe_key` (`rule:installment:date`), then sends via channel adapters; quota from `plans.messaging_quota` per month.
- Notification log per student.
- **Must-test:** running the job twice sends once; quota exhausted → skipped and logged, not failed; paid installment gets no reminder; times computed in institute timezone.

### M8 Super admin, onboarding, branding (PRD 6.1 wizard/CSV, 6.10)
- `admin.ROOT` panel: institutes CRUD, suspend/reactivate, plan assignment, usage (students, staff, messages this month, last active).
- Plan limits enforced by triggers on `students`/`profiles` insert.
- Impersonation: `impersonation_sessions(platform_owner_id, institute_id, reason, expires_at ≤ 30 min)`; `app.current_institute_id()` honours an active session for the platform owner; persistent banner; start/stop audited.
- Onboarding wizard: details + logo → academic year → batches → fee plans → invite staff.
- CSV import: upload → `import_rows` staging with per-row errors → preview → commit in one transaction.
- Branding: logo, primary colour (contrast-checked to WCAG AA), used in UI and PDFs.
- Privacy: per-student data export (JSON + documents zip) and hard delete on request.
- **Must-test:** impersonation expires; suspended tenant blocks all logins; CSV with one bad row commits nothing; student limit enforced.

### M9 Pilot hardening
- PWA manifest + service worker (Serwist), installability on Android Chrome.
- Dashboards finished (PRD 6.9) — each earlier milestone adds its own tiles, M9 polishes.
- Hindi translations, WCAG AA audit, performance budget checks (Lighthouse mobile, < 2 s key pages).
- Security review, backup/restore drill, cross-tenant e2e suite expanded to every table.
- Pilot with 2–3 institutes.

Post-pilot (out of scope): subscription billing, payment gateway, native apps.
