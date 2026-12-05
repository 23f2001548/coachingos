import 'server-only';

import { cache } from 'react';

import { demoStore, isDemoMode } from '@/lib/demo/server';
import { createAnonSupabase } from '@/lib/supabase/anon';

import type { PublicTenant } from './get-tenant-types';

export type { PublicTenant } from './get-tenant-types';

/** Public branding info for a subdomain, or null when no such institute exists. Deduped per request. */
export const getTenant = cache(async (slug: string): Promise<PublicTenant | null> => {
  if (isDemoMode()) return demoStore().tenant(slug);
  const { data, error } = await createAnonSupabase().rpc('get_public_tenant', { p_slug: slug });
  if (error) throw new Error(`get_public_tenant failed: ${error.message}`);
  const row = data?.[0];
  if (!row) return null;
  return { id: row.id, slug: row.slug, name: row.name, logoKey: row.logo_key, status: row.status };
});
