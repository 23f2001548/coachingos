import 'server-only';

import { STUDENT_VIEWERS } from '@/features/students/queries';
import { idParam } from '@/features/students/schemas';
import { requireRole } from '@/lib/auth/session';
import { toViewer } from '@/lib/auth/viewer';
import { demoRecords, isDemoMode } from '@/lib/demo/server';
import type { Json } from '@/lib/supabase/database.types';
import { createServerSupabase } from '@/lib/supabase/server';
import { scheduleSchema, type ScheduleSlot } from './schedule';
import type { BatchDetail, BatchRow } from './types';

const toSchedule = (json: Json): ScheduleSlot[] => {
  const parsed = scheduleSchema.safeParse(json);
  return parsed.success ? (parsed.data as ScheduleSlot[]) : [];
};

const BATCH_COLUMNS = 'id, name, subjects, schedule, capacity, enrollments(student_id, ended_on), batch_teachers(profile_id, profiles(full_name))';

type BatchRecord = {
  id: string;
  name: string;
  subjects: string[];
  schedule: Json;
  capacity: number | null;
  enrollments: { student_id: string; ended_on: string | null }[];
  batch_teachers: { profile_id: string; profiles: { full_name: string } | null }[];
};

function toRow(b: BatchRecord): BatchRow {
  return {
    id: b.id,
    name: b.name,
    subjects: b.subjects,
    schedule: toSchedule(b.schedule),
    capacity: b.capacity,
    enrolledCount: b.enrollments.filter((e) => e.ended_on === null).length,
    teacherNames: b.batch_teachers.flatMap((t) => (t.profiles ? [t.profiles.full_name] : [])),
  };
}

/** Batches this viewer can see (teachers: only their own), by name. */
export async function listBatches(slug: string): Promise<BatchRow[]> {
  const session = await requireRole(slug, STUDENT_VIEWERS);
  if (isDemoMode()) return demoRecords().listBatches(toViewer(session, slug));

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('batches').select(BATCH_COLUMNS).order('name');
  if (error) throw new Error(`Loading batches failed: ${error.message}`);
  return (data as BatchRecord[]).map(toRow);
}

/** Null when the id is malformed, unknown or hidden from this viewer (→ 404). */
export async function getBatch(slug: string, id: string): Promise<BatchDetail | null> {
  const session = await requireRole(slug, STUDENT_VIEWERS);
  if (!idParam.safeParse(id).success) return null;
  if (isDemoMode()) return demoRecords().getBatch(toViewer(session, slug), id);

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('batches')
    .select(`${BATCH_COLUMNS}, roster:enrollments(started_on, ended_on, students(id, roll_number, full_name))`)
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`Loading batch failed: ${error.message}`);
  if (!data) return null;
  const b = data as BatchRecord & {
    roster: { started_on: string; ended_on: string | null; students: { id: string; roll_number: string; full_name: string } | null }[];
  };
  return {
    ...toRow(b),
    teacherIds: b.batch_teachers.map((t) => t.profile_id),
    roster: b.roster
      .flatMap((e) =>
        e.ended_on === null && e.students
          ? [{ studentId: e.students.id, rollNumber: e.students.roll_number, fullName: e.students.full_name, startedOn: e.started_on }]
          : [],
      )
      .sort((x, y) => x.rollNumber.localeCompare(y.rollNumber)),
  };
}

/** Active teachers of the institute, for the batch form. */
export async function listTeachers(slug: string): Promise<{ id: string; fullName: string }[]> {
  await requireRole(slug, ['owner', 'admin']);
  if (isDemoMode()) return demoRecords().teachers(slug);

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('profiles').select('id, full_name').eq('role', 'teacher').eq('is_active', true).order('full_name');
  if (error) throw new Error(`Loading teachers failed: ${error.message}`);
  return data.map((p) => ({ id: p.id, fullName: p.full_name }));
}
