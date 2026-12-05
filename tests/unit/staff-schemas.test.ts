import { inviteStaffSchema, reasonSchema } from '@/features/staff/schemas';

test('valid invite parses and normalises', () => {
  const r = inviteStaffSchema.safeParse({ fullName: ' Asha Rao ', identifier: '98765 43210', role: 'teacher' });
  expect(r.success).toBe(true);
  expect(r.data).toEqual({ fullName: 'Asha Rao', identifier: '98765 43210', role: 'teacher' });
});

test.each([
  [{ fullName: 'Asha Rao', identifier: '9876543210', role: 'student' }, 'role'],
  [{ fullName: 'A', identifier: '9876543210', role: 'teacher' }, 'fullName'],
  [{ fullName: 'Asha Rao', identifier: 'abc', role: 'teacher' }, 'identifier'],
])('invalid invite %j fails on %s', (input, field) => {
  const r = inviteStaffSchema.safeParse(input);
  expect(r.success).toBe(false);
  expect(r.error?.issues.map((i) => i.path[0])).toContain(field);
});

test('reason must be non-blank', () => {
  expect(reasonSchema.safeParse('  ').success).toBe(false);
  expect(reasonSchema.safeParse(' moved to fees ').data).toBe('moved to fees');
});
