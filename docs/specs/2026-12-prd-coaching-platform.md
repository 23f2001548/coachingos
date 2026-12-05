# PRD: Coaching Institute Management Platform

Draft v0.1 · December 2026 · Status: For review

## 1. Overview

A multi-tenant web platform (installable as a PWA) that lets coaching institutes manage students, attendance, fees, exams, notices and admit cards from one place. Many institutes run on a single shared deployment, each fully isolated, and are onboarded by the platform owner on a subscription basis.

**Problem.** Small and mid-size coaching institutes run on notebooks, spreadsheets and WhatsApp groups. Fee dues get missed, attendance is unreliable, admit cards are made by hand, and parents have no single place to check status.

**Solution.** A simple, fast, mobile-friendly system where staff can mark attendance and record fees in seconds, and students and parents can see their own data and notices without calling the office.

## 2. Goals and Non-Goals

### Goals

- Give each institute a complete, branded workspace usable within one day of signup.
- Make fee tracking accurate and auditable: dues, payments, balances, receipts.
- Reduce office workload through automatic reminders and self-service student/parent views.
- Guarantee strict data isolation between institutes.
- Provide a platform owner (super admin) panel to manage institutes and plan limits.

### Non-Goals (v1)

- **Online payment collection and subscription billing integration.** Deferred. In v1 the platform owner assigns plans manually and invoices institutes outside the system. Plan and limit fields still exist in the data model so billing can be plugged in later.
- Online fee collection from parents through a payment gateway.
- Live classes, video lectures, test-taking or LMS features.
- Native iOS and Android apps (PWA only).
- Payroll or staff salary management.

## 3. Users and Personas

| Persona | Description | Primary needs |
| --- | --- | --- |
| Platform owner (super admin) | Runs the SaaS | Create and suspend institutes, set plan limits, support and impersonate |
| Institute owner/admin | Runs one coaching | Full control, reports, staff management, settings |
| Accountant | Handles fees | Record payments, receipts, dues reports |
| Teacher/staff | Takes classes | Mark attendance, view batch students, post notices |
| Student | Enrolled learner | View own attendance, fees, exams, notices, admit card |
| Parent/guardian | Pays and monitors | View child's attendance, dues, notices, receipts |

## 4. Roles and Permissions

Permissions are always scoped to one institute, except the platform owner.

| Capability | Owner/Admin | Accountant | Teacher | Student/Parent |
| --- | --- | --- | --- | --- |
| Manage staff and settings | Yes | No | No | No |
| Create/edit students and batches | Yes | No | View | No |
| Mark attendance | Yes | No | Own batches | No |
| Record/edit payments | Yes | Yes | No | No |
| View fee data | All | All | No | Own only |
| Post notices | Yes | No | Own batches | No |
| Manage exams | Yes | No | Yes | View |
| Generate admit cards | Yes | No | Yes | Own only |
| Reports | All | Fee reports | Attendance | None |

## 5. Scope and Release Phases

**MVP (pilot with 2-3 institutes):** tenancy and auth, students and profiles, batches, fees and receipts, attendance, notices and exams.

**v1.0:** admit cards, automated reminders (email and SMS/WhatsApp), onboarding wizard with CSV import, branding, reports, super admin panel.

**Later:** subscription billing and payment gateway, parent online fee payment, mobile apps, analytics dashboards, custom domains.

## 6. Functional Requirements

### 6.1 Tenancy, Auth and Onboarding

- Each institute is a tenant with its own subdomain (e.g. `abc.yourapp.com`).
- All tenant data carries an `institute_id`; isolation is enforced at the database level with Row-Level Security, not only in application code.
- Login by email or phone with OTP or password. Users belong to exactly one institute (except platform owner).
- Roles as defined in section 4.
- Setup wizard for a new institute: institute details and logo, academic year, create batches, define fee plans, invite staff.
- CSV import for students, guardians and batch enrollments, with validation and an error report before commit.

### 6.2 Student Management and Profiles

- Create, edit, deactivate (soft delete) students. Fields: name, photo, date of birth, gender, phone, address, guardian details, admission date, roll number (auto-generated per institute), status.
- Link one or more guardians to a student; a guardian can have multiple children.
- Student profile page with tabs: **Overview, Attendance, Fees, Exams, Documents**.
- Search and filter by name, roll number, batch, status, fee status.
- Upload documents (ID proof, previous marksheets).

### 6.3 Batches and Enrollment

- Create batches/courses with name, subject(s), schedule, teacher(s), capacity and fee plan.
- Enroll and transfer students between batches, with history preserved.
- A student can be in multiple batches.

### 6.4 Attendance

- Teacher picks batch and date and sees the student list defaulting to Present; toggles absent, late or leave. One-tap save.
- Edit past attendance within an admin-configurable window; edits are logged.
- Student and parent view: calendar and monthly percentage.
- Reports: batch-wise, student-wise, low-attendance list below a configurable threshold.
- Optional notification to the guardian when a student is marked absent.

### 6.5 Fee Management

- **Fee plans:** total fee, fee heads (tuition, registration, material), installment schedule with due dates.
- On enrollment, installments are generated from the plan and can be edited per student (discount, concession with a reason).
- **Manual payment entry page:** select student, see outstanding installments, enter amount, mode (cash, UPI, bank, cheque), reference number, date, remarks. Partial payments are supported and are allocated to the oldest due installment by default.
- **Receipts:** sequential receipt numbers per institute, branded PDF, downloadable and shareable by the parent.
- **Fee history:** full ledger per student showing dues, payments, balance and status (paid, partial, overdue).
- **Corrections:** payments are never hard-deleted. Edits and cancellations require a reason and are recorded in an audit log.
- **Reports:** daily collection, outstanding dues by batch, overdue list, collection by mode, export to CSV.
- Money is stored as integers in the smallest currency unit.

### 6.6 Reminders and Notifications

- Scheduled job sends fee reminders: before due date (configurable), on due date, and recurring after overdue.
- Channels: in-app, email in v1.0; SMS/WhatsApp as an add-on channel with per-institute quota.
- Message templates editable by the institute admin, with variables (student name, amount, due date).
- Notification log per student showing what was sent and when.
- Institutes can disable or customize each reminder type.

### 6.7 Notice Board and Exam Schedule

- Admins and teachers post notices with title, body, attachments, audience (all, specific batch, specific students), pin option and expiry date.
- Students and parents see notices on their dashboard with unread indicators.
- Exams: create exam with name, batch, subjects, date, time, venue, max marks. Calendar and list views.
- Upcoming exams appear on the student dashboard and trigger a notice automatically (optional).

### 6.8 Admit Card Generation

- Admins define an admit card template per institute: logo, header, instructions, signature image.
- Card pulls student photo, name, roll number, batch, exam schedule, venue, and includes a QR code for verification.
- Generate for a single student or in bulk for a batch as a single PDF.
- Optional rule: block generation when overdue fees exceed a threshold, with an admin override.
- Students can download their own admit card once published by the admin.

### 6.9 Reports and Dashboards

- Institute dashboard: total students, today's attendance, fees collected this month, total outstanding, upcoming exams.
- Teacher dashboard: today's batches and pending attendance.
- Student/parent dashboard: attendance percentage, next due, latest notices, upcoming exams.

### 6.10 Platform Super Admin Panel

- Create, edit, suspend and reactivate institutes; set subdomain.
- Assign a plan manually (name, student limit, staff limit, messaging quota, feature flags). No payment processing in v1.
- View usage per institute: student count, staff count, messages sent, last active.
- Secure, logged impersonation for support.
- Platform-level audit log.

## 7. Non-Functional Requirements

- **Security:** row-level tenant isolation, role-based access control, encrypted data in transit and at rest, hashed credentials, rate limiting on login and OTP, signed URLs for private files.
- **Privacy:** student data includes minors; collect only what is needed, support data export and deletion on request.
- **Performance:** key pages load in under 2 seconds on a mid-range phone over 4G; attendance save under 1 second for a batch of 100.
- **Availability:** target 99.5% uptime, daily automated backups with tested restore.
- **Scalability:** shared database supports at least 100 institutes and 50,000 students in v1 without redesign.
- **Usability:** mobile-first layouts, large tap targets for attendance, English plus Hindi interface ready for localization.
- **Auditability:** audit log for fee edits, attendance edits, role changes and impersonation.
- **Accessibility:** basic WCAG AA contrast and keyboard navigation.

## 8. Data Model (High Level)

- `institutes`, `plans`, `institute_settings`
- `users`, `roles`, `staff`, `students`, `guardians`, `student_guardians`
- `batches`, `enrollments`
- `attendance` (student, batch, date, status, marked\_by)
- `fee_plans`, `fee_installments`, `payments`, `receipts`
- `exams`, `exam_subjects`, `admit_cards`
- `notices`, `notice_audiences`, `notifications`, `message_templates`
- `documents`, `audit_logs`

Every tenant table includes `institute_id`, `created_at`, `updated_at`, and soft-delete fields where relevant.

## 9. Proposed Tech Stack

- Next.js with TypeScript, PWA support
- PostgreSQL with Prisma and Row-Level Security
- Auth.js or Clerk for authentication and roles
- Background jobs and cron for reminders (Inngest, BullMQ or Vercel Cron)
- PDF generation with `@react-pdf/renderer` or Puppeteer
- Object storage (S3 or Supabase Storage) for photos and documents
- Email provider (Resend or SES); SMS/WhatsApp provider added later

## 10. Success Metrics

- Time to onboard a new institute to first attendance marked: under one day.
- Percentage of fee payments recorded in the system versus offline: above 90% within 60 days of onboarding.
- Reduction in overdue fees at pilot institutes after reminders: target 20%.
- Weekly active staff per institute and parent portal logins per month.
- Support tickets per institute per month (lower is better).
- Pilot institute retention after the trial period.

## 11. Milestones

1. **Foundation:** tenancy, auth, roles, RLS, subdomains.
2. **Core records:** students, guardians, batches, enrollments, profiles.
3. **Fees:** plans, installments, manual payment entry, receipts, ledger.
4. **Attendance** and attendance reports.
5. **Notices and exams.**
6. **Admit cards** and bulk generation.
7. **Reminders** and notification log.
8. **Super admin panel,** onboarding wizard, CSV import, branding.
9. **Pilot** with 2-3 institutes, collect feedback, harden.
10. **Post-pilot:** subscription billing and payment gateway.

## 12. Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| Tenant data leak | Row-Level Security, automated cross-tenant tests, security review before pilot |
| Staff resist switching from paper and Excel | CSV import, simple attendance UX, hands-on onboarding |
| Wrong fee records cause disputes | Immutable payments, audit log, receipts with sequential numbers |
| Messaging costs rise | Per-institute quotas, templates, email first |
| Scope creep from institute requests | Strict v1 scope, public roadmap, feature flags for custom requests |
| Manual plan management does not scale | Plan fields already modeled; add billing after pilot |

## 13. Open Questions

- Primary market and currency: India only, or multiple countries?
- Which languages are required at launch?
- Do institutes need multiple branches under one account?
- Should parents and students have separate logins or share one?
- Is biometric or QR-based attendance expected, or manual marking only?
- What data retention period is required after a student leaves?
- Which messaging channel matters most to parents: WhatsApp, SMS or email?
- Pricing model to be decided before billing: per student bracket, flat tiers, or per feature?
