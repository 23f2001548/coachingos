'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';

import type { ActionResult } from '@/lib/action-result';
import { can } from '@/lib/auth/permissions';
import { requireSession } from '@/lib/auth/session';
import { toViewer, type Viewer } from '@/lib/auth/viewer';
import { demoRecords, isDemoMode } from '@/lib/demo/server';
import { recordsErrorKey } from '@/lib/records-errors';
import { createServerSupabase } from '@/lib/supabase/server';
import { currentTenantSlug } from '@/lib/tenant/request';
import {
  endEnrollmentSchema,
  enrollSchema,
  formToNewStudent,
  idParam,
  linkGuardianSchema,
  newStudentSchema,
  statusChangeSchema,
  studentFieldsSchema,
  transferSchema,
  unlinkGuardianSchema,
} from './schemas';

const fail = (code: string, values?: Record<string, string>): ActionResult => ({ ok: false, error: recordsErrorKey(code), values });

/** Form values to refill the form after an error (text fields only). */
const formValues = (fd: FormData): Record<string, string> =>
  Object.fromEntries([...fd.entries()].flatMap(([k, v]) => (typeof v === 'string' && !k.startsWith('$') ? [[k, v]] : [])));

const field = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === 'string' ? v : '';
};

/** The editor's viewer, or null when this role may not edit student records. */
async function editor(): Promise<Viewer | null> {
  const slug = await currentTenantSlug();
  if (!slug) throw new Error('Student actions are only available on an institute subdomain');
  const session = await requireSession(slug);
  return can(session.role, 'students.edit') ? toViewer(session, slug) : null;
}

/** Runs a write and turns its outcome into an ActionResult (error codes are shared by SQL and demo). */
async function write(run: () => Promise<string | null>, values?: Record<string, string>): Promise<ActionResult> {
  const code = await run();
  if (code) return fail(code, values);
  refresh();
  return { ok: true };
}

async function rpcError(call: PromiseLike<{ error: { message: string } | null }>): Promise<string | null> {
  const { error } = await call;
  return error ? error.message : null;
}

export async function createStudent(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const v = await editor();
  const values = formValues(fd);
  if (!v) return fail('forbidden', values);
  const parsed = newStudentSchema.safeParse(formToNewStudent(fd));
  if (!parsed.success) return fail('invalid_input', values);
  const input = parsed.data;

  let id: string;
  if (isDemoMode()) {
    const created = demoRecords().createStudent(v, input);
    if (typeof created === 'string') return fail(created, values);
    id = created.id;
  } else {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase.rpc('create_student', {
      p_full_name: input.fullName,
      p_date_of_birth: input.dateOfBirth,
      p_gender: input.gender,
      p_phone: input.phone,
      p_address: input.address,
      p_admission_date: input.admissionDate,
      p_guardians: input.guardians.map((g) => ({
        full_name: g.fullName,
        phone: g.phone,
        email: g.email,
        relation: g.relation,
        is_primary: g.isPrimary,
      })),
      p_batch_id: input.batchId,
    });
    if (error || !data?.[0]) return fail(error?.message ?? 'generic', values);
    id = data[0].id;
  }
  redirect(`/students/${id}`);
}

export async function updateStudent(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const v = await editor();
  const values = formValues(fd);
  if (!v) return fail('forbidden', values);
  const id = idParam.safeParse(field(fd, 'studentId'));
  const parsed = studentFieldsSchema.safeParse(Object.fromEntries(['fullName', 'dateOfBirth', 'gender', 'phone', 'address', 'admissionDate'].map((k) => [k, field(fd, k)])));
  if (!id.success || !parsed.success) return fail('invalid_input', values);
  const input = parsed.data;

  const code = isDemoMode()
    ? demoRecords().updateStudent(v, id.data, input)
    : await rpcError(
        (await createServerSupabase()).rpc('update_student', {
          p_id: id.data,
          p_full_name: input.fullName,
          p_date_of_birth: input.dateOfBirth,
          p_gender: input.gender,
          p_phone: input.phone,
          p_address: input.address,
          p_admission_date: input.admissionDate,
        }),
      );
  if (code) return fail(code, values);
  redirect(`/students/${id.data}`);
}

export async function changeStudentStatus(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const v = await editor();
  if (!v) return fail('forbidden');
  const parsed = statusChangeSchema.safeParse({ studentId: field(fd, 'studentId'), status: field(fd, 'status'), reason: field(fd, 'reason') });
  if (!parsed.success) return fail(parsed.error.issues.some((i) => i.path[0] === 'reason') ? 'reason_required' : 'invalid_input');
  const { studentId, status, reason } = parsed.data;
  return write(async () =>
    isDemoMode()
      ? demoRecords().setStudentStatus(v, studentId, status, reason)
      : rpcError((await createServerSupabase()).rpc('set_student_status', { p_id: studentId, p_status: status, p_reason: reason })),
  );
}

export async function linkGuardian(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const v = await editor();
  const values = formValues(fd);
  if (!v) return fail('forbidden', values);
  const parsed = linkGuardianSchema.safeParse(
    Object.fromEntries(['studentId', 'fullName', 'phone', 'email', 'relation', 'isPrimary'].map((k) => [k, field(fd, k)])),
  );
  if (!parsed.success) return fail('invalid_input', values);
  const { studentId, ...g } = parsed.data;
  return write(
    async () =>
      isDemoMode()
        ? demoRecords().linkGuardian(v, studentId, g)
        : rpcError(
            (await createServerSupabase()).rpc('link_guardian', {
              p_student: studentId,
              p_full_name: g.fullName,
              p_phone: g.phone,
              p_email: g.email,
              p_relation: g.relation,
              p_is_primary: g.isPrimary,
            }),
          ),
    values,
  );
}

export async function unlinkGuardian(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const v = await editor();
  if (!v) return fail('forbidden');
  const parsed = unlinkGuardianSchema.safeParse({ studentId: field(fd, 'studentId'), guardianId: field(fd, 'guardianId') });
  if (!parsed.success) return fail('invalid_input');
  const { studentId, guardianId } = parsed.data;
  return write(async () =>
    isDemoMode()
      ? demoRecords().unlinkGuardian(v, studentId, guardianId)
      : rpcError((await createServerSupabase()).rpc('unlink_guardian', { p_student: studentId, p_guardian: guardianId })),
  );
}

export async function enrollStudent(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const v = await editor();
  if (!v) return fail('forbidden');
  const parsed = enrollSchema.safeParse({ studentId: field(fd, 'studentId'), batchId: field(fd, 'batchId'), on: field(fd, 'on') });
  if (!parsed.success) return fail('invalid_input');
  const { studentId, batchId, on } = parsed.data;
  return write(async () =>
    isDemoMode()
      ? demoRecords().enroll(v, studentId, batchId, on)
      : rpcError((await createServerSupabase()).rpc('enroll_student', { p_student: studentId, p_batch: batchId, p_started_on: on })),
  );
}

export async function transferStudent(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const v = await editor();
  if (!v) return fail('forbidden');
  const parsed = transferSchema.safeParse({
    studentId: field(fd, 'studentId'),
    fromBatchId: field(fd, 'fromBatchId'),
    toBatchId: field(fd, 'toBatchId'),
    on: field(fd, 'on'),
  });
  if (!parsed.success) return fail('invalid_input');
  const { studentId, fromBatchId, toBatchId, on } = parsed.data;
  return write(async () =>
    isDemoMode()
      ? demoRecords().transfer(v, studentId, fromBatchId, toBatchId, on)
      : rpcError(
          (await createServerSupabase()).rpc('transfer_student', {
            p_student: studentId,
            p_from_batch: fromBatchId,
            p_to_batch: toBatchId,
            p_on: on,
          }),
        ),
  );
}

export async function endEnrollment(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const v = await editor();
  if (!v) return fail('forbidden');
  const parsed = endEnrollmentSchema.safeParse({
    studentId: field(fd, 'studentId'),
    batchId: field(fd, 'batchId'),
    on: field(fd, 'on'),
    reason: field(fd, 'reason'),
  });
  if (!parsed.success) return fail('invalid_input');
  const { studentId, batchId, on, reason } = parsed.data;
  return write(async () =>
    isDemoMode()
      ? demoRecords().endEnrollment(v, studentId, batchId, on, reason)
      : rpcError((await createServerSupabase()).rpc('end_enrollment', { p_student: studentId, p_batch: batchId, p_on: on, p_reason: reason })),
  );
}
