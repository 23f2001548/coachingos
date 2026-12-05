import { createDemoStore, isDemoEnabled } from '@/lib/demo/store';

test('demo mode only in non-production with DEMO_MODE=true', () => {
  expect(isDemoEnabled({ DEMO_MODE: 'true', NODE_ENV: 'development' })).toBe(true);
  expect(isDemoEnabled({ DEMO_MODE: 'true', NODE_ENV: 'production' })).toBe(false);
  expect(isDemoEnabled({ DEMO_MODE: 'false', NODE_ENV: 'development' })).toBe(false);
});

test('tenants: alpha/beta active, closed suspended, others unknown', () => {
  const s = createDemoStore();
  expect(s.tenant('alpha')).toMatchObject({ name: 'Alpha Academy', status: 'active' });
  expect(s.tenant('closed')).toMatchObject({ status: 'suspended' });
  expect(s.tenant('nope')).toBeNull();
});

test('password sign-in by email or phone', () => {
  const s = createDemoStore();
  expect(s.signIn({ type: 'email', email: 'owner@alpha.test' }, 'password123')?.role).toBe('owner');
  expect(s.signIn({ type: 'phone', phone: '+919999900001' }, 'password123')?.email).toBe('teacher@alpha.test');
  expect(s.signIn({ type: 'email', email: 'owner@alpha.test' }, 'wrong')).toBeNull();
  expect(s.signIn({ type: 'email', email: 'nobody@alpha.test' }, 'password123')).toBeNull();
});

test('staff list is per institute and staff roles only', () => {
  const s = createDemoStore();
  const emails = s.staff('alpha').map((u) => u.email);
  expect(emails).toContain('teacher@alpha.test');
  expect(emails).not.toContain('student@alpha.test');
  expect(emails).not.toContain('teacher@beta.test');
});

test('role change follows the database rules', () => {
  const s = createDemoStore();
  const id = (email: string) => s.byEmail(email)!.id;
  expect(s.changeRole(id('admin@alpha.test'), id('teacher@alpha.test'), 'accountant', 'fees')).toBeNull();
  expect(s.byEmail('teacher@alpha.test')!.role).toBe('accountant');
  expect(s.changeRole(id('admin@alpha.test'), id('owner@alpha.test'), 'admin', 'x')).toBe('forbidden');
  expect(s.changeRole(id('admin@alpha.test'), id('teacher@alpha.test'), 'owner', 'x')).toBe('forbidden');
  expect(s.changeRole(id('owner@alpha.test'), id('owner@alpha.test'), 'admin', 'x')).toBe('last_owner');
  expect(s.changeRole(id('owner@alpha.test'), id('admin@alpha.test'), 'teacher', ' ')).toBe('reason_required');
  expect(s.changeRole(id('owner@beta.test'), id('admin@alpha.test'), 'teacher', 'x')).toBe('forbidden');
  expect(s.changeRole(id('teacher@beta.test'), id('admin@beta.test'), 'teacher', 'x')).toBe('forbidden');
});

test('deactivation keeps one active owner', () => {
  const s = createDemoStore();
  const id = (email: string) => s.byEmail(email)!.id;
  expect(s.setActive(id('owner@alpha.test'), id('owner@alpha.test'), false, 'x')).toBe('last_owner');
  expect(s.setActive(id('owner@alpha.test'), id('admin@alpha.test'), false, 'left')).toBeNull();
  expect(s.byEmail('admin@alpha.test')!.isActive).toBe(false);
});

test('invite adds a staff member and rejects duplicates', () => {
  const s = createDemoStore();
  const owner = s.byEmail('owner@alpha.test')!.id;
  expect(s.invite(owner, { fullName: 'New Teacher', identifier: { type: 'email', email: 'new@alpha.test' }, role: 'teacher' })).toBeNull();
  expect(s.staff('alpha').map((u) => u.email)).toContain('new@alpha.test');
  expect(s.invite(owner, { fullName: 'Dup', identifier: { type: 'email', email: 'owner@beta.test' }, role: 'teacher' })).toBe('already_exists');
});
