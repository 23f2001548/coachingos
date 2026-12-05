export const STUDENT_STATUSES = ['active', 'inactive', 'alumni'] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export const GENDERS = ['female', 'male', 'other'] as const;
export type Gender = (typeof GENDERS)[number];

export const GUARDIAN_RELATIONS = ['mother', 'father', 'guardian', 'other'] as const;
export type GuardianRelation = (typeof GUARDIAN_RELATIONS)[number];

export type EnrollmentEndReason = 'transfer' | 'left' | 'completed';

export type StudentListRow = {
  id: string;
  rollNumber: string;
  fullName: string;
  status: StudentStatus;
  batchNames: string[];
  primaryGuardianPhone: string | null;
};

export type GuardianLink = {
  guardianId: string;
  fullName: string;
  phone: string;
  email: string | null;
  relation: GuardianRelation;
  isPrimary: boolean;
};

export type EnrollmentRow = {
  id: string;
  batchId: string;
  batchName: string;
  startedOn: string;
  endedOn: string | null;
  endReason: EnrollmentEndReason | null;
};

export type StudentDetail = {
  id: string;
  rollNumber: string;
  fullName: string;
  dateOfBirth: string | null;
  gender: Gender | null;
  phone: string | null;
  address: string | null;
  admissionDate: string;
  status: StudentStatus;
  guardians: GuardianLink[];
  enrollments: EnrollmentRow[];
};

export type StudentFilters = { q: string; batchId: string | null; status: StudentStatus | 'all'; page: number };

export const PAGE_SIZE = 50;

/** The page actually served: a page past the end (stale link, edited URL) becomes the last page. */
export function servedPage(page: number, total: number): number {
  return Math.min(page, Math.max(1, Math.ceil(total / PAGE_SIZE)));
}
