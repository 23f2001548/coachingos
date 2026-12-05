import { createClient } from '@supabase/supabase-js';

import type { Database } from '../../src/lib/supabase/database.types';

/**
 * Service-role client for CLI scripts (bypasses RLS). Separate from src/lib/supabase/admin.ts because
 * that file imports `server-only`, which throws outside Next.js.
 */
export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local');
  }
  return createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function run(main: () => Promise<void>) {
  try {
    await main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
