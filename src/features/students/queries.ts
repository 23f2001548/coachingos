import 'server-only';

import { requireRole } from '@/lib/auth/session';
import { toViewer } from '@/lib/auth/viewer';
import { demoRecords, isDemoMode } from '@/lib/demo/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { idParam, toSearchPattern } from './schemas';
import { PAGE_SIZE, type StudentDetail, type StudentFilters, type StudentListRow } from './types';

/** Roles with `students.view` (PRD §4); which students each one sees is decided by RLS. */
export const STUDENT_VIEWERS = ['owner', 'admin', 'teacher'] as const;

export async function listStudents(slug: string, f: StudentFilters): Promise<{ rows: StudentListRow[]; total: number }> {
  const session = await requireRole(slug, STUDENT_VIEWERS);
  if (isDemoMode()) return demoRecords().listStudents(toViewer(session, slug), f);

  const supabase = await createServerSupabase();
  let query = supabase
    .from('students')
    .select('id, roll_number, full_name, status, enrollments(ended_on, batches(name)), student_guardians(is_primary, guardians(phone))', {
      count: 'exact',
    });

  if (f.batchId) {
    // Two steps keep the embedded enrollments complete (an !inner filter would drop the other batches).
    const { data: inBatch, error } = await supabase.from('enrollments').select('student_id').eq('batch_id', f.batchId).is('ended_on', null);
    if (error) throw new Error(`Loading batch students failed: ${error.message}`);
    query = query.in('id', inBatch.map((e) => e.student_id));
  }
  const pattern = toSearchPattern(f.q);
  if (pattern) query = query.or(`full_name.ilike.%${pattern}%,roll_number.ilike.%${pattern}%`);
  if (f.status !== 'all') query = query.eq('status', f.status);

  const { data, count, error } = await query.order('roll_number').range((f.page - 1) * PAGE_SIZE, f.page * PAGE_SIZE - 1);
  if (error) throw new Error(`Loading students failed: ${error.message}`);
  return {
    total: count ?? 0,
    rows: data.map((s) => ({
      id: s.id,
      rollNumber: s.roll_number,
      fullName: s.full_name,
      status: s.status,
      batchNames: s.enrollments.flatMap((e) => (e.ended_on === null && e.batches ? [e.batches.name] : [])),
      primaryGuardianPhone: s.student_guardians.find((g) => g.is_primary)?.guardians?.phone ?? null,
    })),
  };
}

// One literal, so supabase-js can infer the row type from it.
const STUDENT_DETAIL_COLUMNS =
  'id, roll_number, full_name, date_of_birth, gender, phone, address, admission_date, status, student_guardians(relation, is_primary, created_at, guardians(id, full_name, phone, email)), enrollments(id, batch_id, started_on, ended_on, end_reason, batches(name))';

/** Null when the id is malformed, unknown, in another institute or hidden from this viewer (→ 404). */
export async function getStudent(slug: string, id: string): Promise<StudentDetail | null> {
  const session = await requireRole(slug, STUDENT_VIEWERS);
  if (!idParam.safeParse(id).success) return null;
  if (isDemoMode()) return demoRecords().getStudent(toViewer(session, slug), id);

  const supabase = await createServerSupabase();
  const { data: s, error } = await supabase
    .from('students')
    .select(STUDENT_DETAIL_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`Loading student failed: ${error.message}`);
  if (!s) return null;

  return {
    id: s.id,
    rollNumber: s.roll_number,
    fullName: s.full_name,
    dateOfBirth: s.date_of_birth,
    gender: s.gender,
    phone: s.phone,
    address: s.address,
    admissionDate: s.admission_date,
    status: s.status,
    guardians: s.student_guardians
      .flatMap((l) =>
        l.guardians
          ? [{ guardianId: l.guardians.id, fullName: l.guardians.full_name, phone: l.guardians.phone, email: l.guardians.email, relation: l.relation, isPrimary: l.is_primary }]
          : [],
      )
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)),
    enrollments: s.enrollments
      .flatMap((e) =>
        e.batches
          ? [{ id: e.id, batchId: e.batch_id, batchName: e.batches.name, startedOn: e.started_on, endedOn: e.ended_on, endReason: e.end_reason }]
          : [],
      )
      .sort((a, b) => Number(a.endedOn !== null) - Number(b.endedOn !== null) || b.startedOn.localeCompare(a.startedOn)),
  };
}

/** Dashboard figures for this viewer: active students and batches they can see. */
export async function recordCounts(slug: string): Promise<{ activeStudents: number; batches: number }> {
  const session = await requireRole(slug, STUDENT_VIEWERS);
  if (isDemoMode()) return demoRecords().counts(toViewer(session, slug));

  const supabase = await createServerSupabase();
  const [students, batches] = await Promise.all([
    supabase.from('students').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    supabase.from('batches').select('id', { count: 'exact', head: true }),
  ]);
  if (students.error || batches.error) throw new Error('Loading record counts failed');
  return { activeStudents: students.count ?? 0, batches: batches.count ?? 0 };
}
