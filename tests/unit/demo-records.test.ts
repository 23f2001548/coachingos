import type { NewStudentInput } from '@/features/students/schemas';
import type { StudentFilters } from '@/features/students/types';
import type { Viewer } from '@/lib/auth/viewer';
import { createDemoRecords } from '@/lib/demo/records';
import { demoIds } from '@/lib/demo/records-seed';
import { createDemoStore } from '@/lib/demo/store';

const owner: Viewer = { userId: 'demo-alpha-owner', role: 'owner', slug: 'alpha' };
const accountant: Viewer = { userId: 'demo-alpha-accountant', role: 'accountant', slug: 'alpha' };
const teacher: Viewer = { userId: 'demo-alpha-teacher', role: 'teacher', slug: 'alpha' };
const student: Viewer = { userId: 'demo-alpha-student', role: 'student', slug: 'alpha' };
const guardian: Viewer = { userId: 'demo-alpha-guardian', role: 'guardian', slug: 'alpha' };
const betaOwner: Viewer = { userId: 'demo-beta-owner', role: 'owner', slug: 'beta' };

const ALL: StudentFilters = { q: '', batchId: null, status: 'all', page: 1 };
const JEE = demoIds.batch(1);
const NEET = demoIds.batch(2);
const MATHS = demoIds.batch(3);
const jeeStudents = [1, 2, 3, 7, 9].map(demoIds.student);
const TODAY = '2026-12-06';

function newStudent(over: { guardianPhone?: string; batchId?: string | null; fullName?: string } = {}): NewStudentInput {
  return {
    fullName: over.fullName ?? 'Ishaan Verma',
    dateOfBirth: null,
    gender: null,
    phone: null,
    address: null,
    admissionDate: TODAY,
    guardians: [{ fullName: 'Pooja Verma', phone: over.guardianPhone ?? '+919812300050', email: null, relation: 'mother', isPrimary: true }],
    batchId: over.batchId ?? null,
  };
}

let r: ReturnType<typeof createDemoRecords>;
beforeEach(() => {
  r = createDemoRecords(createDemoStore(), () => TODAY);
});

describe('visibility', () => {
  it('owner sees all 12 alpha students and no beta ones', () => {
    expect(r.listStudents(owner, ALL).total).toBe(12);
    expect(r.getStudent(betaOwner, demoIds.student(1))).toBeNull();
    expect(r.listStudents(betaOwner, ALL).rows.map((s) => s.id).sort()).toEqual([demoIds.student(101), demoIds.student(102)]);
  });

  it('accountant sees every student of the institute', () => {
    expect(r.listStudents(accountant, ALL).total).toBe(12);
  });

  it('teacher sees only students currently in their batches', () => {
    expect(r.listStudents(teacher, ALL).rows.map((s) => s.id).sort()).toEqual([...jeeStudents].sort());
    expect(r.getStudent(teacher, demoIds.student(4))).toBeNull(); // NEET only
    expect(r.getStudent(teacher, demoIds.student(11))).toBeNull(); // left JEE earlier
  });

  it('student sees themself, guardian sees their two children', () => {
    expect(r.listStudents(student, ALL).rows.map((s) => s.id)).toEqual([demoIds.student(1)]);
    expect(r.listStudents(guardian, ALL).rows.map((s) => s.id).sort()).toEqual([demoIds.student(7), demoIds.student(8)]);
  });

  it('unknown ids are null, not errors', () => {
    expect(r.getStudent(owner, 'not-a-real-id')).toBeNull();
    expect(r.getBatch(owner, 'not-a-real-id')).toBeNull();
  });

  it('teacher sees only the batch they teach', () => {
    expect(r.listBatches(teacher).map((b) => b.id)).toEqual([JEE]);
    expect(r.getBatch(teacher, NEET)).toBeNull();
  });

  it('counts follow visibility', () => {
    expect(r.counts(owner)).toEqual({ activeStudents: 11, batches: 3 });
    expect(r.counts(teacher)).toEqual({ activeStudents: jeeStudents.length, batches: 1 });
  });
});

describe('roster filters', () => {
  it('defaults to active students, matches name or roll prefix', () => {
    expect(r.listStudents(owner, { ...ALL, status: 'active' }).total).toBe(11);
    expect(r.listStudents(owner, { ...ALL, q: 'nair' }).rows.map((s) => s.rollNumber)).toEqual(['2026-0007', '2026-0008']);
    expect(r.listStudents(owner, { ...ALL, q: '2026-0003' }).rows.map((s) => s.fullName)).toEqual(['Kabir Singh']);
  });

  it('finds a roll number by its sequence part alone', () => {
    expect(r.listStudents(owner, { ...ALL, q: '0003' }).rows.map((s) => s.fullName)).toEqual(['Kabir Singh']);
  });

  it('serves the last page when asked for a page past the end', () => {
    const result = r.listStudents(owner, { ...ALL, page: 99 });
    expect(result.page).toBe(1);
    expect(result.rows).toHaveLength(12);
  });

  it('serves page 1 of nothing when no student matches', () => {
    const result = r.listStudents(owner, { ...ALL, q: 'zzz', page: 2 });
    expect(result).toEqual({ rows: [], total: 0, page: 1 });
  });

  it('filters by an open enrollment in a batch', () => {
    expect(r.listStudents(owner, { ...ALL, batchId: NEET }).total).toBe(2);
  });

  it('treats search syntax as plain text', () => {
    expect(r.listStudents(owner, { ...ALL, q: 'a,b%(' }).total).toBe(0);
  });

  it('pages by 50', () => {
    for (let i = 0; i < 45; i++) r.createStudent(owner, newStudent({ guardianPhone: `+91981234${String(i).padStart(4, '0')}`, fullName: `Bulk Student ${i}` }));
    expect(r.listStudents(owner, ALL).rows).toHaveLength(50);
    expect(r.listStudents(owner, { ...ALL, page: 2 }).rows).toHaveLength(7);
  });

  it('lists batch names and the primary guardian phone', () => {
    const diya = r.listStudents(owner, { ...ALL, q: 'Diya' }).rows[0];
    expect(diya.batchNames.sort()).toEqual(['Class 10 Maths', 'JEE Physics 2027']);
    expect(diya.primaryGuardianPhone).toBe('+919812300002');
  });
});

describe('createStudent', () => {
  it('gives the next roll number of the admission year', () => {
    expect(r.createStudent(owner, newStudent())).toEqual({ id: expect.any(String), rollNumber: '2026-0013' });
    expect(r.createStudent(owner, newStudent({ guardianPhone: '+919812300051' }))).toMatchObject({ rollNumber: '2026-0014' });
  });

  it('links an existing guardian with the same phone (siblings)', () => {
    const created = r.createStudent(owner, newStudent({ guardianPhone: '+919812300007' }));
    if (typeof created === 'string') throw new Error(created);
    expect(r.getStudent(owner, created.id)!.guardians[0].guardianId).toBe(demoIds.guardian(7));
    expect(r.listStudents(guardian, ALL).total).toBe(3);
  });

  it('is refused for teachers', () => {
    expect(r.createStudent(teacher, newStudent())).toBe('forbidden');
  });

  it('enrolls in the first batch, and refuses a full one without creating anything', () => {
    expect(r.createStudent(owner, newStudent({ batchId: NEET }))).toBe('batch_full');
    expect(r.listStudents(owner, ALL).total).toBe(12);
    const created = r.createStudent(owner, newStudent({ batchId: MATHS }));
    if (typeof created === 'string') throw new Error(created);
    expect(r.getStudent(owner, created.id)!.enrollments).toMatchObject([{ batchId: MATHS, startedOn: TODAY, endedOn: null }]);
    expect(created.rollNumber).toBe('2026-0013'); // the refused attempt used no number
  });
});

describe('enrollments', () => {
  it('refuses a full batch until a seat frees up', () => {
    const six = demoIds.student(6);
    expect(r.enroll(owner, six, NEET, TODAY)).toBe('batch_full');
    expect(r.transfer(owner, demoIds.student(1), JEE, NEET, TODAY)).toBe('batch_full');
    expect(r.getStudent(owner, demoIds.student(1))!.enrollments.find((e) => e.batchId === JEE)!.endedOn).toBeNull();
    expect(r.setStudentStatus(owner, demoIds.student(4), 'inactive', 'Left the city')).toBeNull();
    expect(r.enroll(owner, six, NEET, TODAY)).toBeNull();
    expect(r.enroll(owner, six, NEET, TODAY)).toBe('already_enrolled');
  });

  it('keeps history on transfer', () => {
    const one = demoIds.student(1);
    expect(r.transfer(owner, one, JEE, MATHS, TODAY)).toBeNull();
    const history = r.getStudent(owner, one)!.enrollments;
    expect(history.find((e) => e.batchId === JEE)).toMatchObject({ endedOn: TODAY, endReason: 'transfer' });
    expect(history.find((e) => e.batchId === MATHS)).toMatchObject({ startedOn: TODAY, endedOn: null });
    expect(r.transfer(owner, one, MATHS, MATHS, TODAY)).toBe('same_batch');
    expect(r.transfer(owner, one, JEE, MATHS, TODAY)).toBe('not_enrolled');
  });

  it('refuses a transfer or end dated before the enrollment started', () => {
    expect(r.transfer(owner, demoIds.student(1), JEE, MATHS, '2026-05-31')).toBe('invalid_input');
    expect(r.endEnrollment(owner, demoIds.student(1), JEE, '2026-05-31', 'left')).toBe('invalid_input');
  });

  it('ends an enrollment with a reason', () => {
    expect(r.endEnrollment(owner, demoIds.student(3), JEE, TODAY, 'completed')).toBeNull();
    expect(r.getStudent(owner, demoIds.student(3))!.enrollments[0]).toMatchObject({ endedOn: TODAY, endReason: 'completed' });
  });

  it('refuses another institute\'s ids and inactive students', () => {
    expect(r.enroll(owner, demoIds.student(1), demoIds.batch(101), TODAY)).toBe('not_found');
    expect(r.enroll(owner, demoIds.student(101), MATHS, TODAY)).toBe('not_found');
    expect(r.enroll(owner, demoIds.student(11), MATHS, TODAY)).toBe('student_inactive');
    expect(r.enroll(teacher, demoIds.student(1), MATHS, TODAY)).toBe('forbidden');
  });
});

describe('status and guardians', () => {
  it('needs a reason to change status; alumni closes enrollments as completed', () => {
    expect(r.setStudentStatus(owner, demoIds.student(2), 'alumni', ' ')).toBe('reason_required');
    expect(r.setStudentStatus(owner, demoIds.student(2), 'alumni', 'Finished the course')).toBeNull();
    const two = r.getStudent(owner, demoIds.student(2))!;
    expect(two.status).toBe('alumni');
    expect(two.enrollments.every((e) => e.endedOn === TODAY && e.endReason === 'completed')).toBe(true);
  });

  it('keeps at least one guardian, promotes the next one when the primary goes', () => {
    const one = demoIds.student(1);
    expect(r.unlinkGuardian(owner, one, demoIds.guardian(1))).toBe('last_guardian');
    expect(r.linkGuardian(owner, one, { fullName: 'Vikram Sharma', phone: '+919812300061', email: null, relation: 'father', isPrimary: false })).toBeNull();
    expect(r.unlinkGuardian(owner, one, demoIds.guardian(1))).toBeNull();
    expect(r.getStudent(owner, one)!.guardians).toMatchObject([{ fullName: 'Vikram Sharma', isPrimary: true }]);
  });

  it('a new primary guardian replaces the old primary', () => {
    const one = demoIds.student(1);
    r.linkGuardian(owner, one, { fullName: 'Vikram Sharma', phone: '+919812300061', email: null, relation: 'father', isPrimary: true });
    expect(r.getStudent(owner, one)!.guardians.filter((g) => g.isPrimary).map((g) => g.phone)).toEqual(['+919812300061']);
  });

  it('refuses a duplicate link and a fourth guardian', () => {
    const one = demoIds.student(1);
    const g = (phone: string) => ({ fullName: 'Some Guardian', phone, email: null, relation: 'other' as const, isPrimary: false });
    expect(r.linkGuardian(owner, one, g('+919812300001'))).toBe('guardian_already_linked');
    expect(r.linkGuardian(owner, one, g('+919812300071'))).toBeNull();
    expect(r.linkGuardian(owner, one, g('+919812300072'))).toBeNull();
    expect(r.linkGuardian(owner, one, g('+919812300073'))).toBe('invalid_input');
  });
});

describe('saveBatch', () => {
  const input = { name: 'Foundation Chemistry', subjects: ['Chemistry'], schedule: [], capacity: 20, teacherIds: ['demo-alpha-teacher'] };

  it('creates a batch the teacher then sees', () => {
    const saved = r.saveBatch(owner, null, input);
    if (typeof saved === 'string') throw new Error(saved);
    expect(r.listBatches(teacher).map((b) => b.name).sort()).toEqual(['Foundation Chemistry', 'JEE Physics 2027']);
  });

  it('refuses a capacity below current enrollments', () => {
    expect(r.saveBatch(owner, NEET, { ...input, name: 'NEET Biology 2027', capacity: 1, teacherIds: [] })).toBe('capacity_below_enrolled');
  });

  it('refuses unknown teachers and duplicate names', () => {
    expect(r.saveBatch(owner, null, { ...input, teacherIds: ['demo-beta-teacher'] })).toBe('invalid_input');
    expect(r.saveBatch(owner, null, { ...input, name: 'jee physics 2027' })).toBe('name_taken');
  });

  it('is refused for teachers', () => {
    expect(r.saveBatch(teacher, null, input)).toBe('forbidden');
  });
});
