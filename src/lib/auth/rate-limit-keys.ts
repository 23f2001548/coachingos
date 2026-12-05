import { createHash } from 'node:crypto';

export type AuthAction = 'password' | 'otp_send' | 'otp_verify';
export type RateLimitRule = { key: string; max: number; windowSeconds: number };

/**
 * App-level login/OTP limits (PRD 7). Supabase Auth limits by IP, but every auth call comes from
 * this server's IP, so its limits alone would be one bucket shared by all users of all institutes.
 */
const LIMITS: Record<AuthAction, { perIp: [number, number]; perAccount: [number, number] }> = {
  password: { perIp: [20, 300], perAccount: [10, 900] },
  otp_send: { perIp: [10, 900], perAccount: [3, 900] },
  otp_verify: { perIp: [20, 300], perAccount: [10, 900] },
};

/** Client IP as set by the hosting proxy (first X-Forwarded-For hop). */
export function clientIp(getHeader: (name: string) => string | null): string {
  const forwarded = getHeader('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || getHeader('x-real-ip')?.trim() || 'unknown';
}

// Hashed so the limits table never stores raw emails, phone numbers or IPs.
const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export function authRateLimits(action: AuthAction, ip: string, identifier: string): RateLimitRule[] {
  const { perIp, perAccount } = LIMITS[action];
  return [
    { key: hash(`${action}:ip:${ip}`), max: perIp[0], windowSeconds: perIp[1] },
    { key: hash(`${action}:account:${identifier}`), max: perAccount[0], windowSeconds: perAccount[1] },
  ];
}
