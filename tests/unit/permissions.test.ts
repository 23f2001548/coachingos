import { can, type Capability, type Role } from '@/lib/auth/permissions';

// PRD §4, transcribed. Row scope ("own batches", "own only") is enforced by RLS, not here.
test.each([
  ['owner', 'staff.manage', true], ['admin', 'staff.manage', true], ['accountant', 'staff.manage', false],
  ['owner', 'settings.manage', true], ['teacher', 'settings.manage', false],
  ['teacher', 'students.view', true], ['teacher', 'students.edit', false], ['admin', 'students.edit', true],
  ['teacher', 'attendance.mark', true], ['accountant', 'attendance.mark', false],
  ['accountant', 'payments.record', true], ['teacher', 'payments.record', false],
  ['accountant', 'fees.view', true], ['teacher', 'fees.view', false],
  ['student', 'fees.view', true], ['guardian', 'fees.view', true],
  ['teacher', 'notices.post', true], ['accountant', 'notices.post', false],
  ['teacher', 'exams.manage', true], ['student', 'exams.manage', false], ['student', 'exams.view', true],
  ['teacher', 'admitCards.generate', true], ['student', 'admitCards.viewOwn', true], ['student', 'admitCards.generate', false],
  ['owner', 'reports.all', true], ['accountant', 'reports.fees', true], ['accountant', 'reports.all', false],
  ['teacher', 'reports.attendance', true], ['guardian', 'reports.attendance', false],
  ['platform_owner', 'payments.record', false],
] as [Role, Capability, boolean][])('can(%s, %s) = %s', (role, cap, expected) => {
  expect(can(role, cap)).toBe(expected);
});
