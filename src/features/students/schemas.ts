import { z } from 'zod';

import { normalizeIdentifier } from '@/lib/auth/identifier';
import { todayInIndia } from '@/lib/dates';
import { GENDERS, GUARDIAN_RELATIONS, STUDENT_STATUSES, type StudentFilters } from './types';

export const idParam = z.uuid();

/** Form fields send '' for "not given"; treat it as null. */
const blankToNull = (v: unknown) => (v === '' || v === undefined ? null : v);

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v));

const indianPhone = z
  .string()
  .transform((v, ctx) => {
    const id = normalizeIdentifier(v);
    if (id.type !== 'phone') {
      ctx.addIssue({ code: 'custom', message: 'phone' });
      return z.NEVER;
    }
    return id.phone;
  });

const checkbox = z.preprocess((v) => v === true || v === 'on' || v === 'true', z.boolean());

export const reasonSchema = z.string().trim().min(3).max(200);

export const studentFieldsSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  dateOfBirth: z.preprocess(
    blankToNull,
    isoDate.refine((v) => v >= '1940-01-01' && v <= todayInIndia()).nullable(),
  ),
  gender: z.preprocess(blankToNull, z.enum(GENDERS).nullable()),
  phone: z.preprocess(blankToNull, indianPhone.nullable()),
  address: z.preprocess(blankToNull, z.string().trim().max(300).nullable()),
  admissionDate: isoDate,
});
export type StudentFieldsInput = z.infer<typeof studentFieldsSchema>;

export const guardianInputSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: indianPhone,
  email: z.preprocess(blankToNull, z.email().nullable()),
  relation: z.enum(GUARDIAN_RELATIONS),
  isPrimary: checkbox,
});
export type GuardianInput = z.infer<typeof guardianInputSchema>;

export const newStudentSchema = studentFieldsSchema.extend({
  guardians: z
    .array(guardianInputSchema)
    .min(1)
    .max(3)
    .refine((list) => list.filter((g) => g.isPrimary).length === 1, { message: 'one_primary' }),
  batchId: z.preprocess(blankToNull, z.uuid().nullable()),
});
export type NewStudentInput = z.infer<typeof newStudentSchema>;

export const statusChangeSchema = z.object({
  studentId: z.uuid(),
  status: z.enum(STUDENT_STATUSES),
  reason: reasonSchema,
});

export const enrollSchema = z.object({ studentId: z.uuid(), batchId: z.uuid(), on: isoDate });

export const transferSchema = z.object({ studentId: z.uuid(), fromBatchId: z.uuid(), toBatchId: z.uuid(), on: isoDate });

export const endEnrollmentSchema = z.object({
  studentId: z.uuid(),
  batchId: z.uuid(),
  on: isoDate,
  reason: z.enum(['left', 'completed']),
});

export const linkGuardianSchema = guardianInputSchema.extend({ studentId: z.uuid() });

export const unlinkGuardianSchema = z.object({ studentId: z.uuid(), guardianId: z.uuid() });

const GUARDIAN_FIELDS = ['fullName', 'phone', 'email', 'relation', 'isPrimary'] as const;
const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === 'string' ? v : '';
};

/** Reads the add-student form (`guardians.0.fullName` …) into the shape newStudentSchema expects. */
export function formToNewStudent(fd: FormData): unknown {
  const guardians: Record<string, string>[] = [];
  for (let i = 0; i < 3; i++) {
    const block = Object.fromEntries(GUARDIAN_FIELDS.map((f) => [f, text(fd, `guardians.${i}.${f}`)]));
    if (block.fullName.trim() || block.phone.trim() || block.email.trim()) guardians.push(block);
  }
  return {
    fullName: text(fd, 'fullName'),
    dateOfBirth: text(fd, 'dateOfBirth'),
    gender: text(fd, 'gender'),
    phone: text(fd, 'phone'),
    address: text(fd, 'address'),
    admissionDate: text(fd, 'admissionDate'),
    batchId: text(fd, 'batchId'),
    guardians,
  };
}

type SearchParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/** Roster filters from the URL; anything invalid falls back to the default instead of failing. */
export function parseStudentFilters(sp: SearchParams): StudentFilters {
  const status = first(sp.status);
  const page = Number.parseInt(first(sp.page), 10);
  const batchId = first(sp.batchId);
  return {
    q: first(sp.q).trim().slice(0, 100),
    batchId: idParam.safeParse(batchId).success ? batchId : null,
    status: status === 'all' || (STUDENT_STATUSES as readonly string[]).includes(status) ? (status as StudentFilters['status']) : 'active',
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/**
 * Search text safe to embed in a PostgREST `or=(…ilike…)` filter and a LIKE pattern: separators,
 * parentheses and wildcards become spaces. Null when nothing is left.
 */
export function toSearchPattern(q: string): string | null {
  const cleaned = q.replace(/[,()%*\\_:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
  return cleaned ? cleaned : null;
}
