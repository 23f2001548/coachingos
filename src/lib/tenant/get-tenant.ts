import 'server-only';

import { cache } from 'react';

import { createAnonSupabase } from '@/lib/supabase/anon';

export type PublicTenant = {
  id: string;
  slug: string;
  name: string;
  logoKey: string | null;
  status: 'active' | 'suspended';
};

/** Public branding info for a subdomain, or null when no such institute exists. Deduped per request. */
export const getTenant = cache(async (slug: string): Promise<PublicTenant | null> => {
  const { data, error } = await createAnonSupabase().rpc('get_public_tenant', { p_slug: slug });
  if (error) throw new Error(`get_public_tenant failed: ${error.message}`);
  const row = data?.[0];
  if (!row) return null;
  return { id: row.id, slug: row.slug, name: row.name, logoKey: row.logo_key, status: row.status };
});
