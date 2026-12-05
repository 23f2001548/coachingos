/**
 * DEVELOPMENT-ONLY demo records. Same rows and ids as the M2 block of supabase/seed.sql.
 * Alpha: JEE Physics (taught by demo-alpha-teacher), NEET Biology (full, 2/2), Class 10 Maths (unlimited);
 * 12 students, 0007 and 0008 are siblings whose guardian Suresh Nair is guardian@alpha.test.
 */
import type { ScheduleSlot } from '@/features/batches/schedule';
import type { EnrollmentEndReason, Gender, GuardianRelation, StudentStatus } from '@/features/students/types';

export type StudentRec = {
  id: string;
  slug: string;
  rollNumber: string;
  fullName: string;
  dateOfBirth: string | null;
  gender: Gender | null;
  phone: string | null;
  address: string | null;
  admissionDate: string;
  status: StudentStatus;
  profileId: string | null;
};
export type GuardianRec = { id: string; slug: string; fullName: string; phone: string; email: string | null; profileId: string | null };
export type LinkRec = { studentId: string; guardianId: string; relation: GuardianRelation; isPrimary: boolean; seq: number };
export type BatchRec = { id: string; slug: string; name: string; subjects: string[]; schedule: ScheduleSlot[]; capacity: number | null };
export type TeacherRec = { batchId: string; profileId: string };
export type EnrollmentRec = {
  id: string;
  slug: string;
  studentId: string;
  batchId: string;
  startedOn: string;
  endedOn: string | null;
  endReason: EnrollmentEndReason | null;
};

export type RecordsData = {
  students: StudentRec[];
  guardians: GuardianRec[];
  links: LinkRec[];
  batches: BatchRec[];
  teachers: TeacherRec[];
  enrollments: EnrollmentRec[];
  /** next value per `${slug}|${kind}` */
  counters: Map<string, number>;
};

const uuid = (prefix: string, n: number) => `00000000-0000-4000-8000-00000000${prefix}${String(n).padStart(3, '0')}`;
export const demoIds = {
  student: (n: number) => uuid('a', n),
  batch: (n: number) => uuid('b', n),
  guardian: (n: number) => uuid('c', n),
};

const slots = (days: number[], start: string, end: string): ScheduleSlot[] =>
  days.map((day) => ({ day: day as ScheduleSlot['day'], start, end }));

// [n, slug, roll, name, gender, dob, status, guardian n, relation, batches open, batches closed]
type StudentSeed = [number, string, string, string, Gender, string, StudentStatus, number, GuardianRelation, number[], number[]];
const STUDENTS: StudentSeed[] = [
  [1, 'alpha', '2026-0001', 'Aarav Sharma', 'male', '2010-04-12', 'active', 1, 'mother', [1], []],
  [2, 'alpha', '2026-0002', 'Diya Patel', 'female', '2010-08-23', 'active', 2, 'father', [1, 3], []],
  [3, 'alpha', '2026-0003', 'Kabir Singh', 'male', '2011-01-05', 'active', 3, 'mother', [1], []],
  [4, 'alpha', '2026-0004', 'Ananya Iyer', 'female', '2010-11-30', 'active', 4, 'mother', [2], []],
  [5, 'alpha', '2026-0005', 'Vihaan Reddy', 'male', '2010-06-17', 'active', 5, 'father', [2], []],
  [6, 'alpha', '2026-0006', 'Ishita Gupta', 'female', '2011-03-09', 'active', 6, 'mother', [3], []],
  [7, 'alpha', '2026-0007', 'Arjun Nair', 'male', '2010-09-14', 'active', 7, 'father', [1], []],
  [8, 'alpha', '2026-0008', 'Meera Nair', 'female', '2012-02-20', 'active', 7, 'father', [3], []],
  [9, 'alpha', '2026-0009', 'Rohan Das', 'male', '2010-12-01', 'active', 9, 'mother', [1], []],
  [10, 'alpha', '2026-0010', 'Saanvi Joshi', 'female', '2011-05-27', 'active', 10, 'father', [3], []],
  [11, 'alpha', '2026-0011', 'Aditya Kumar', 'male', '2010-07-03', 'inactive', 11, 'mother', [], [1]],
  [12, 'alpha', '2026-0012', 'Tanvi Mehta', 'female', '2011-10-19', 'active', 12, 'mother', [3], []],
  [101, 'beta', '2026-0001', 'Riya Kapoor', 'female', '2010-02-11', 'active', 101, 'father', [101], []],
  [102, 'beta', '2026-0002', 'Dev Malhotra', 'male', '2010-10-08', 'active', 102, 'mother', [101], []],
];

const GUARDIANS: [number, string, string][] = [
  [1, 'Neha Sharma', '+919812300001'],
  [2, 'Rakesh Patel', '+919812300002'],
  [3, 'Harpreet Kaur', '+919812300003'],
  [4, 'Lakshmi Iyer', '+919812300004'],
  [5, 'Srinivas Reddy', '+919812300005'],
  [6, 'Sunita Gupta', '+919812300006'],
  [7, 'Suresh Nair', '+919812300007'],
  [9, 'Mitali Das', '+919812300009'],
  [10, 'Prakash Joshi', '+919812300010'],
  [11, 'Rekha Kumari', '+919812300011'],
  [12, 'Kavita Mehta', '+919812300012'],
  [101, 'Anil Kapoor', '+919812300101'],
  [102, 'Pooja Malhotra', '+919812300102'],
];

export function seedRecords(): RecordsData {
  const batches: BatchRec[] = [
    { id: demoIds.batch(1), slug: 'alpha', name: 'JEE Physics 2027', subjects: ['Physics'], schedule: slots([1, 3, 5], '16:00', '17:30'), capacity: 30 },
    { id: demoIds.batch(2), slug: 'alpha', name: 'NEET Biology 2027', subjects: ['Biology'], schedule: slots([2, 4], '07:00', '08:30'), capacity: 2 },
    { id: demoIds.batch(3), slug: 'alpha', name: 'Class 10 Maths', subjects: ['Mathematics'], schedule: slots([6], '10:00', '12:00'), capacity: null },
    { id: demoIds.batch(101), slug: 'beta', name: 'Foundation Batch', subjects: ['Physics', 'Chemistry'], schedule: slots([1], '17:00', '18:30'), capacity: 40 },
  ];

  const guardians: GuardianRec[] = GUARDIANS.map(([n, fullName, phone]) => ({
    id: demoIds.guardian(n),
    slug: n > 100 ? 'beta' : 'alpha',
    fullName,
    phone,
    email: null,
    profileId: n === 7 ? 'demo-alpha-guardian' : null,
  }));

  const students: StudentRec[] = [];
  const links: LinkRec[] = [];
  const enrollments: EnrollmentRec[] = [];
  let seq = 0;
  for (const [n, slug, rollNumber, fullName, gender, dateOfBirth, status, g, relation, open, closed] of STUDENTS) {
    const id = demoIds.student(n);
    students.push({
      id,
      slug,
      rollNumber,
      fullName,
      dateOfBirth,
      gender,
      phone: null,
      address: null,
      admissionDate: '2026-06-01',
      status,
      profileId: n === 1 ? 'demo-alpha-student' : null,
    });
    links.push({ studentId: id, guardianId: demoIds.guardian(g), relation, isPrimary: true, seq: seq++ });
    for (const b of open) {
      enrollments.push({ id: `enr-${n}-${b}`, slug, studentId: id, batchId: demoIds.batch(b), startedOn: '2026-06-01', endedOn: null, endReason: null });
    }
    for (const b of closed) {
      enrollments.push({ id: `enr-${n}-${b}-closed`, slug, studentId: id, batchId: demoIds.batch(b), startedOn: '2026-06-01', endedOn: '2026-10-31', endReason: 'left' });
    }
  }

  return {
    students,
    guardians,
    links,
    batches,
    teachers: [{ batchId: demoIds.batch(1), profileId: 'demo-alpha-teacher' }],
    enrollments,
    counters: new Map([
      ['alpha|roll:2026', 13],
      ['beta|roll:2026', 3],
    ]),
  };
}
