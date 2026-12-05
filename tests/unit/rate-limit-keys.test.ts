import { authRateLimits, clientIp } from '@/lib/auth/rate-limit-keys';

const headers = (h: Record<string, string>) => (name: string) => h[name.toLowerCase()] ?? null;

test('client IP is the first x-forwarded-for entry', () => {
  expect(clientIp(headers({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }))).toBe('203.0.113.7');
});
test('falls back to x-real-ip, then unknown', () => {
  expect(clientIp(headers({ 'x-real-ip': '198.51.100.2' }))).toBe('198.51.100.2');
  expect(clientIp(headers({}))).toBe('unknown');
});

test('each action limits per IP and per account', () => {
  const rules = authRateLimits('password', '203.0.113.7', 'ravi@example.com');
  expect(rules.map((r) => [r.max, r.windowSeconds])).toEqual([[20, 300], [10, 900]]);
  expect(authRateLimits('otp_send', 'ip', 'id').map((r) => r.max)).toEqual([10, 3]);
  expect(authRateLimits('otp_verify', 'ip', 'id').map((r) => r.max)).toEqual([20, 10]);
});

test('keys are hashed (no raw email/phone stored) and distinct per action and scope', () => {
  const [ip, account] = authRateLimits('password', '203.0.113.7', 'ravi@example.com');
  expect(ip.key).toMatch(/^[0-9a-f]{64}$/);
  expect(account.key).not.toContain('ravi');
  expect(ip.key).not.toBe(account.key);
  expect(authRateLimits('otp_send', '203.0.113.7', 'ravi@example.com')[1].key).not.toBe(account.key);
  expect(authRateLimits('password', '203.0.113.7', 'ravi@example.com')[1].key).toBe(account.key);
});
