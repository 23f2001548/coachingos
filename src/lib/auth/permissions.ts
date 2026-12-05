import type { Role } from './roles';

export type { Role } from './roles';

export type Capability =
  | 'staff.manage'
  | 'settings.manage'
  | 'students.edit'
  | 'students.view'
  | 'attendance.mark'
  | 'payments.record'
  | 'fees.view'
  | 'notices.post'
  | 'exams.manage'
  | 'exams.view'
  | 'admitCards.generate'
  | 'admitCards.viewOwn'
  | 'reports.all'
  | 'reports.fees'
  | 'reports.attendance';

const OWNER_ADMIN: readonly Capability[] = [
  'staff.manage', 'settings.manage', 'students.edit', 'students.view', 'attendance.mark',
  'payments.record', 'fees.view', 'notices.post', 'exams.manage', 'exams.view',
  'admitCards.generate', 'reports.all', 'reports.fees', 'reports.attendance',
];

const PORTAL: readonly Capability[] = ['fees.view', 'exams.view', 'admitCards.viewOwn'];

/**
 * Role-level grants from PRD §4. This answers "may this role ever do X?" — which rows it may touch
 * ("own batches", "own only") is enforced by RLS policies in the database.
 */
const GRANTS: Record<Role, ReadonlySet<Capability>> = {
  owner: new Set(OWNER_ADMIN),
  admin: new Set(OWNER_ADMIN),
  accountant: new Set(['payments.record', 'fees.view', 'reports.fees']),
  teacher: new Set([
    'students.view', 'attendance.mark', 'notices.post', 'exams.manage', 'exams.view',
    'admitCards.generate', 'reports.attendance',
  ]),
  student: new Set(PORTAL),
  guardian: new Set(PORTAL),
  // The platform owner acts on tenants only through impersonation (M8), never directly.
  platform_owner: new Set(),
};

export function can(role: Role, capability: Capability): boolean {
  return GRANTS[role].has(capability);
}
