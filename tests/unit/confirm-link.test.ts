import { nextPathAfterConfirm, parseConfirmParams } from '@/features/auth/confirm-link';
import { setPasswordSchema } from '@/features/auth/schemas';
import { tenantOrigin } from '@/lib/tenant/host';

test.each(['invite', 'recovery', 'magiclink', 'email'])('accepts type %s with a token hash', (type) => {
  expect(parseConfirmParams(new URLSearchParams({ token_hash: 'abc123', type }))).toEqual({ tokenHash: 'abc123', type });
});

test.each([
  [{ type: 'invite' }],
  [{ token_hash: 'abc123' }],
  [{ token_hash: 'abc123', type: 'signup' }],
  [{ token_hash: '', type: 'invite' }],
])('rejects %j', (params) => {
  expect(parseConfirmParams(new URLSearchParams(params as Record<string, string>))).toBeNull();
});

test('invite and recovery go to set-password, others to dashboard', () => {
  expect(nextPathAfterConfirm('invite')).toBe('/set-password');
  expect(nextPathAfterConfirm('recovery')).toBe('/set-password');
  expect(nextPathAfterConfirm('magiclink')).toBe('/dashboard');
});

test('password must be 8–72 chars and match confirmation', () => {
  expect(setPasswordSchema.safeParse({ password: 'longenough', confirm: 'longenough' }).success).toBe(true);
  expect(setPasswordSchema.safeParse({ password: 'short', confirm: 'short' }).success).toBe(false);
  expect(setPasswordSchema.safeParse({ password: 'longenough', confirm: 'different1' }).success).toBe(false);
});

test('tenant origin uses http only for local dev roots', () => {
  expect(tenantOrigin('alpha', 'localhost:3000')).toBe('http://alpha.localhost:3000');
  expect(tenantOrigin('alpha', 'coachingos.in')).toBe('https://alpha.coachingos.in');
});
