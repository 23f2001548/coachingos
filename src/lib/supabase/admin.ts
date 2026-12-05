import 'server-only';

import { createClient } from '@supabase/supabase-js';

import { supabaseUrl } from '@/lib/env';
import type { Database } from './database.types';

/**
 * Service-role client: BYPASSES RLS. Only for server code that has already checked the caller's
 * role (staff invites) — never import from client components. Scripts use scripts/lib/service-client.ts.
 */
export function createAdminSupabase() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('Missing environment variable SUPABASE_SERVICE_ROLE_KEY');
  return createClient<Database>(supabaseUrl(), key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
