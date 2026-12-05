import type { SupabaseClient } from '@supabase/supabase-js';

import { checkTenantAccess } from '@/lib/auth/tenant-access';
import type { Database } from '@/lib/supabase/database.types';

/**
 * Local scope clears this browser's session cookie before any network call, so it is removed even if
 * the auth server errors, and it does not revoke the user's sessions on other devices or subdomains.
 */
export const LOCAL_SIGN_OUT = { scope: 'local' } as const;

/** Signs the user out again unless their profile belongs to this subdomain's institute (Review Focus 1). */
export async function confirmTenant(supabase: SupabaseClient<Database>, userId: string, slug: string): Promise<boolean> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_active, institutes(slug)')
    .eq('id', userId)
    .maybeSingle();

  const access = checkTenantAccess(
    profile ? { role: profile.role, instituteSlug: profile.institutes?.slug ?? null, isActive: profile.is_active } : null,
    slug,
  );
  if (access === 'ok') return true;
  await supabase.auth.signOut(LOCAL_SIGN_OUT);
  return false;
}
