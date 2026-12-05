import { checkTenantAccess } from '@/lib/auth/tenant-access';

test('null profile', () => expect(checkTenantAccess(null, 'alpha')).toBe('no-profile'));
test('inactive profile', () =>
  expect(checkTenantAccess({ role: 'teacher', instituteSlug: 'alpha', isActive: false }, 'alpha')).toBe('no-profile'));
test('other tenant', () =>
  expect(checkTenantAccess({ role: 'owner', instituteSlug: 'beta', isActive: true }, 'alpha')).toBe('wrong-tenant'));
test('platform owner on tenant host', () =>
  expect(checkTenantAccess({ role: 'platform_owner', instituteSlug: null, isActive: true }, 'alpha')).toBe('wrong-tenant'));
test('match', () =>
  expect(checkTenantAccess({ role: 'owner', instituteSlug: 'alpha', isActive: true }, 'alpha')).toBe('ok'));
