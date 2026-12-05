/**
 * DEVELOPMENT-ONLY in-memory students, guardians, batches and enrollments for DEMO_MODE.
 * Every rule mirrors the SQL: visibility = app.can_view_student / batches_select
 * (supabase/migrations/20261206000800), writes = the RPCs in 20261206000900, with the same error codes.
 * Checks run before any change, so a refused call leaves no trace (the SQL gets that from its transaction).
 */
import type { BatchInput } from '@/features/batches/schemas';
import type { BatchDetail, BatchRow } from '@/features/batches/types';
import type { GuardianInput, NewStudentInput, StudentFieldsInput } from '@/features/students/schemas';
import { toSearchPattern } from '@/features/students/schemas';
import {
  PAGE_SIZE,
  servedPage,
  type EnrollmentRow,
  type StudentDetail,
  type StudentFilters,
  type StudentListRow,
  type StudentStatus,
} from '@/features/students/types';
import type { Viewer } from '@/lib/auth/viewer';
import type { RecordsError } from '@/lib/records-errors';
import { formatRollNumber, rollCounterKind } from '@/lib/roll-number';
import { seedRecords, type BatchRec, type EnrollmentRec, type StudentRec } from './records-seed';
import type { DemoStore } from './store';

/** The parts of the demo user store the records need (names, teacher checks). */
export type DemoPeople = Pick<DemoStore, 'byId' | 'staff'>;

const READ_ALL = new Set(['owner', 'admin', 'accountant']);
const MANAGERS = new Set(['owner', 'admin']);

export function createDemoRecords(people: DemoPeople, today: () => string) {
  const data = seedRecords();
  let linkSeq = data.links.length;

  const isOpen = (e: EnrollmentRec) => e.endedOn === null;
  const openEnrollments = (filter: (e: EnrollmentRec) => boolean) => data.enrollments.filter((e) => isOpen(e) && filter(e));
  const teaches = (v: Viewer, batchId: string) =>
    v.role === 'teacher' && data.teachers.some((t) => t.batchId === batchId && t.profileId === v.userId);

  function canView(v: Viewer, s: StudentRec): boolean {
    if (s.slug !== v.slug) return false;
    if (READ_ALL.has(v.role)) return true;
    if (v.role === 'teacher') return openEnrollments((e) => e.studentId === s.id).some((e) => teaches(v, e.batchId));
    if (v.role === 'student') return s.profileId === v.userId;
    if (v.role === 'guardian') {
      return data.links.some(
        (l) => l.studentId === s.id && data.guardians.find((g) => g.id === l.guardianId)?.profileId === v.userId,
      );
    }
    return false;
  }

  function canSeeBatch(v: Viewer, b: BatchRec): boolean {
    if (b.slug !== v.slug) return false;
    if (READ_ALL.has(v.role)) return true;
    if (teaches(v, b.id)) return true;
    if (v.role === 'student' || v.role === 'guardian') {
      return openEnrollments((e) => e.batchId === b.id).some((e) => canView(v, studentById(e.studentId)!));
    }
    return false;
  }

  const studentById = (id: string) => data.students.find((s) => s.id === id);
  const studentIn = (v: Viewer, id: string) => {
    const s = studentById(id);
    return s && s.slug === v.slug ? s : undefined;
  };
  const batchIn = (v: Viewer, id: string) => data.batches.find((b) => b.id === id && b.slug === v.slug);
  const visibleBatch = (v: Viewer, id: string) => {
    const b = data.batches.find((x) => x.id === id);
    return b && canSeeBatch(v, b) ? b : undefined;
  };
  const linksOf = (studentId: string) => data.links.filter((l) => l.studentId === studentId).sort((a, b) => a.seq - b.seq);
  const openCount = (batchId: string) => openEnrollments((e) => e.batchId === batchId).length;

  /** Checks of app.enroll_row, without changing anything. */
  function enrollCheck(v: Viewer, studentId: string, batchId: string): RecordsError | null {
    const b = batchIn(v, batchId);
    if (!b) return 'not_found';
    if (openEnrollments((e) => e.studentId === studentId && e.batchId === batchId).length) return 'already_enrolled';
    if (b.capacity !== null && openCount(batchId) >= b.capacity) return 'batch_full';
    return null;
  }

  function openEnrollment(v: Viewer, studentId: string, batchId: string, on: string) {
    data.enrollments.push({ id: crypto.randomUUID(), slug: v.slug, studentId, batchId, startedOn: on, endedOn: null, endReason: null });
  }

  /** Checks of app.link_guardian_row, without changing anything. */
  function linkCheck(v: Viewer, studentId: string, phone: string, pending: string[] = []): RecordsError | null {
    const existing = data.guardians.find((g) => g.slug === v.slug && g.phone === phone);
    const links = linksOf(studentId);
    if (pending.includes(phone)) return 'invalid_input';
    if (existing && links.some((l) => l.guardianId === existing.id)) return 'guardian_already_linked';
    if (links.length + pending.length >= 3) return 'invalid_input';
    return null;
  }

  function link(v: Viewer, studentId: string, g: GuardianInput) {
    let guardian = data.guardians.find((x) => x.slug === v.slug && x.phone === g.phone);
    if (!guardian) {
      guardian = { id: crypto.randomUUID(), slug: v.slug, fullName: g.fullName, phone: g.phone, email: g.email, profileId: null };
      data.guardians.push(guardian);
    }
    if (g.isPrimary) for (const l of linksOf(studentId)) l.isPrimary = false;
    data.links.push({ studentId, guardianId: guardian.id, relation: g.relation, isPrimary: g.isPrimary, seq: linkSeq++ });
  }

  function enrollmentRows(v: Viewer, studentId: string): EnrollmentRow[] {
    return data.enrollments
      .filter((e) => e.studentId === studentId)
      .flatMap((e) => {
        const b = visibleBatch(v, e.batchId);
        return b ? [{ id: e.id, batchId: e.batchId, batchName: b.name, startedOn: e.startedOn, endedOn: e.endedOn, endReason: e.endReason }] : [];
      })
      .sort((a, b) => Number(a.endedOn !== null) - Number(b.endedOn !== null) || b.startedOn.localeCompare(a.startedOn));
  }

  function batchRow(b: BatchRec): BatchRow {
    const teacherIds = data.teachers.filter((t) => t.batchId === b.id).map((t) => t.profileId);
    return {
      id: b.id,
      name: b.name,
      subjects: [...b.subjects],
      schedule: [...b.schedule],
      capacity: b.capacity,
      enrolledCount: openCount(b.id),
      teacherNames: teacherIds.map((id) => people.byId(id)?.fullName ?? '').filter(Boolean),
    };
  }

  const teacherList = (slug: string) =>
    people.staff(slug).filter((u) => u.role === 'teacher' && u.isActive).map((u) => ({ id: u.id, fullName: u.fullName }));

  return {
    listStudents(v: Viewer, f: StudentFilters): { rows: StudentListRow[]; total: number; page: number } {
      const pattern = toSearchPattern(f.q)?.toLowerCase() ?? null;
      const matches = data.students
        .filter((s) => canView(v, s))
        .filter((s) => f.status === 'all' || s.status === f.status)
        .filter((s) => !f.batchId || openEnrollments((e) => e.studentId === s.id && e.batchId === f.batchId).length > 0)
        .filter((s) => !pattern || s.fullName.toLowerCase().includes(pattern) || s.rollNumber.toLowerCase().includes(pattern))
        .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
      const page = servedPage(f.page, matches.length);
      const rows = matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((s) => {
        const primary = linksOf(s.id).find((l) => l.isPrimary);
        return {
          id: s.id,
          rollNumber: s.rollNumber,
          fullName: s.fullName,
          status: s.status,
          batchNames: openEnrollments((e) => e.studentId === s.id).flatMap((e) => visibleBatch(v, e.batchId)?.name ?? []),
          primaryGuardianPhone: data.guardians.find((g) => g.id === primary?.guardianId)?.phone ?? null,
        };
      });
      return { rows, total: matches.length, page };
    },

    getStudent(v: Viewer, id: string): StudentDetail | null {
      const s = studentById(id);
      if (!s || !canView(v, s)) return null;
      const guardians = linksOf(s.id)
        .map((l) => {
          const g = data.guardians.find((x) => x.id === l.guardianId)!;
          return { guardianId: g.id, fullName: g.fullName, phone: g.phone, email: g.email, relation: l.relation, isPrimary: l.isPrimary };
        })
        .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
      return {
        id: s.id,
        rollNumber: s.rollNumber,
        fullName: s.fullName,
        dateOfBirth: s.dateOfBirth,
        gender: s.gender,
        phone: s.phone,
        address: s.address,
        admissionDate: s.admissionDate,
        status: s.status,
        guardians,
        enrollments: enrollmentRows(v, s.id),
      };
    },

    createStudent(v: Viewer, input: NewStudentInput): { id: string; rollNumber: string } | RecordsError {
      if (!MANAGERS.has(v.role)) return 'forbidden';
      const primaries = input.guardians.filter((g) => g.isPrimary).length;
      if (input.guardians.length < 1 || input.guardians.length > 3 || primaries !== 1) return 'invalid_input';
      if (new Set(input.guardians.map((g) => g.phone)).size !== input.guardians.length) return 'invalid_input';
      if (input.batchId) {
        const refused = enrollCheck(v, '', input.batchId);
        if (refused) return refused;
      }

      const kind = `${v.slug}|${rollCounterKind(input.admissionDate)}`;
      const seq = data.counters.get(kind) ?? 1;
      data.counters.set(kind, seq + 1);
      const student: StudentRec = {
        id: crypto.randomUUID(),
        slug: v.slug,
        rollNumber: formatRollNumber(Number(input.admissionDate.slice(0, 4)), seq),
        fullName: input.fullName,
        dateOfBirth: input.dateOfBirth,
        gender: input.gender,
        phone: input.phone,
        address: input.address,
        admissionDate: input.admissionDate,
        status: 'active',
        profileId: null,
      };
      data.students.push(student);
      for (const g of input.guardians) link(v, student.id, g);
      if (input.batchId) openEnrollment(v, student.id, input.batchId, input.admissionDate);
      return { id: student.id, rollNumber: student.rollNumber };
    },

    updateStudent(v: Viewer, id: string, input: StudentFieldsInput): RecordsError | null {
      if (!MANAGERS.has(v.role)) return 'forbidden';
      const s = studentIn(v, id);
      if (!s) return 'not_found';
      Object.assign(s, input);
      return null;
    },

    setStudentStatus(v: Viewer, id: string, status: StudentStatus, reason: string): RecordsError | null {
      if (!MANAGERS.has(v.role)) return 'forbidden';
      if (reason.trim().length < 3) return 'reason_required';
      const s = studentIn(v, id);
      if (!s) return 'not_found';
      if (s.status === status) return null;
      s.status = status;
      if (status !== 'active') {
        for (const e of openEnrollments((x) => x.studentId === id)) {
          e.endedOn = today() > e.startedOn ? today() : e.startedOn;
          e.endReason = status === 'alumni' ? 'completed' : 'left';
        }
      }
      return null;
    },

    linkGuardian(v: Viewer, studentId: string, input: GuardianInput): RecordsError | null {
      if (!MANAGERS.has(v.role)) return 'forbidden';
      if (!studentIn(v, studentId)) return 'not_found';
      const refused = linkCheck(v, studentId, input.phone);
      if (refused) return refused;
      link(v, studentId, input);
      return null;
    },

    unlinkGuardian(v: Viewer, studentId: string, guardianId: string): RecordsError | null {
      if (!MANAGERS.has(v.role)) return 'forbidden';
      if (!studentIn(v, studentId)) return 'not_found';
      const links = linksOf(studentId);
      const target = links.find((l) => l.guardianId === guardianId);
      if (!target) return 'not_found';
      if (links.length <= 1) return 'last_guardian';
      data.links.splice(data.links.indexOf(target), 1);
      if (target.isPrimary) linksOf(studentId)[0].isPrimary = true;
      return null;
    },

    listBatches(v: Viewer): BatchRow[] {
      return data.batches
        .filter((b) => canSeeBatch(v, b))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(batchRow);
    },

    getBatch(v: Viewer, id: string): BatchDetail | null {
      const b = visibleBatch(v, id);
      if (!b) return null;
      const roster = openEnrollments((e) => e.batchId === b.id)
        .flatMap((e) => {
          const s = studentById(e.studentId)!;
          return canView(v, s) ? [{ studentId: s.id, rollNumber: s.rollNumber, fullName: s.fullName, startedOn: e.startedOn }] : [];
        })
        .sort((x, y) => x.rollNumber.localeCompare(y.rollNumber));
      return { ...batchRow(b), teacherIds: data.teachers.filter((t) => t.batchId === b.id).map((t) => t.profileId), roster };
    },

    saveBatch(v: Viewer, id: string | null, input: BatchInput): { id: string } | RecordsError {
      if (!MANAGERS.has(v.role)) return 'forbidden';
      const teacherIds = [...new Set(input.teacherIds)];
      const valid = new Set(teacherList(v.slug).map((t) => t.id));
      if (input.schedule.length > 14 || input.subjects.length > 8 || teacherIds.some((t) => !valid.has(t))) return 'invalid_input';
      if (data.batches.some((b) => b.slug === v.slug && b.id !== id && b.name.toLowerCase() === input.name.toLowerCase())) {
        return 'name_taken';
      }

      let batch: BatchRec | undefined;
      if (id) {
        batch = batchIn(v, id);
        if (!batch) return 'not_found';
        if (input.capacity !== null && openCount(id) > input.capacity) return 'capacity_below_enrolled';
        Object.assign(batch, { name: input.name, subjects: input.subjects, schedule: input.schedule, capacity: input.capacity });
      } else {
        batch = { id: crypto.randomUUID(), slug: v.slug, ...input };
        delete (batch as Partial<BatchInput>).teacherIds;
        data.batches.push(batch);
      }
      const batchId = batch.id;
      data.teachers = data.teachers.filter((t) => t.batchId !== batchId).concat(teacherIds.map((profileId) => ({ batchId, profileId })));
      return { id: batchId };
    },

    enroll(v: Viewer, studentId: string, batchId: string, on: string): RecordsError | null {
      if (!MANAGERS.has(v.role)) return 'forbidden';
      const s = studentIn(v, studentId);
      if (!s) return 'not_found';
      if (s.status !== 'active') return 'student_inactive';
      const refused = enrollCheck(v, studentId, batchId);
      if (refused) return refused;
      openEnrollment(v, studentId, batchId, on);
      return null;
    },

    transfer(v: Viewer, studentId: string, fromBatchId: string, toBatchId: string, on: string): RecordsError | null {
      if (!MANAGERS.has(v.role)) return 'forbidden';
      if (fromBatchId === toBatchId) return 'same_batch';
      if (!studentIn(v, studentId)) return 'not_found';
      const open = openEnrollments((e) => e.studentId === studentId && e.batchId === fromBatchId)[0];
      if (!open) return 'not_enrolled';
      if (on < open.startedOn) return 'invalid_input';
      const refused = enrollCheck(v, studentId, toBatchId);
      if (refused) return refused;
      open.endedOn = on;
      open.endReason = 'transfer';
      openEnrollment(v, studentId, toBatchId, on);
      return null;
    },

    endEnrollment(v: Viewer, studentId: string, batchId: string, on: string, reason: 'left' | 'completed'): RecordsError | null {
      if (!MANAGERS.has(v.role)) return 'forbidden';
      if (reason !== 'left' && reason !== 'completed') return 'invalid_input';
      if (!studentIn(v, studentId)) return 'not_found';
      const open = openEnrollments((e) => e.studentId === studentId && e.batchId === batchId)[0];
      if (!open) return 'not_enrolled';
      if (on < open.startedOn) return 'invalid_input';
      open.endedOn = on;
      open.endReason = reason;
      return null;
    },

    counts(v: Viewer): { activeStudents: number; batches: number } {
      return {
        activeStudents: data.students.filter((s) => s.status === 'active' && canView(v, s)).length,
        batches: data.batches.filter((b) => canSeeBatch(v, b)).length,
      };
    },

    teachers: teacherList,
  };
}

export type DemoRecords = ReturnType<typeof createDemoRecords>;
