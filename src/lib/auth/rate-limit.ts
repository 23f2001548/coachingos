import 'server-only';

import { headers } from 'next/headers';

import { createAdminSupabase } from '@/lib/supabase/admin';
import { authRateLimits, clientIp, type AuthAction } from './rate-limit-keys';

/**
 * Records one auth attempt and returns false when the caller's IP or the account is over its limit.
 * Fails open (logs and allows) if the limits table is unreachable: Supabase Auth's own limits stay
 * in place as a backstop, and a database hiccup should not lock everyone out of signing in.
 */
export async function allowAuthAttempt(action: AuthAction, identifier: string): Promise<boolean> {
  const h = await headers();
  const rules = authRateLimits(action, clientIp((name) => h.get(name)), identifier);
  try {
    const admin = createAdminSupabase();
    const results = await Promise.all(
      rules.map((r) =>
        admin.rpc('consume_rate_limit', { p_key: r.key, p_max: r.max, p_window_seconds: r.windowSeconds }),
      ),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) throw failed.error;
    return results.every((r) => r.data === true);
  } catch (err) {
    console.error('auth rate limit check failed; allowing attempt', err);
    return true;
  }
}
