import 'server-only';

import { forbidden, redirect } from 'next/navigation';
import { cache } from 'react';

import { currentDemoUser, demoStore, isDemoMode } from '@/lib/demo/server';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Role } from './roles';
import { checkTenantAccess } from './tenant-access';

export type SessionContext = {
  userId: string;
  instituteId: string;
  role: Role;
  fullName: string;
};

/** The signed-in user's context on this tenant, or null (signed out, no profile, other institute). */
export const getSessionContext = cache(async (tenantSlug: string): Promise<SessionContext | null> => {
  if (isDemoMode()) return demoSessionContext(tenantSlug);
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // RLS returns nothing for inactive profiles and suspended institutes.
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, full_name, is_active, institute_id, institutes(slug)')
    .eq('id', user.id)
    .maybeSingle();

  const access = checkTenantAccess(
    profile
      ? { role: profile.role, instituteSlug: profile.institutes?.slug ?? null, isActive: profile.is_active }
      : null,
    tenantSlug,
  );
  if (access !== 'ok' || !profile?.institute_id) return null;

  return { userId: profile.id, instituteId: profile.institute_id, role: profile.role, fullName: profile.full_name };
});

async function demoSessionContext(tenantSlug: string): Promise<SessionContext | null> {
  const user = await currentDemoUser();
  const tenant = demoStore().tenant(tenantSlug);
  if (!user || !tenant || tenant.status !== 'active') return null;
  const access = checkTenantAccess({ role: user.role, instituteSlug: user.slug, isActive: user.isActive }, tenantSlug);
  if (access !== 'ok') return null;
  return { userId: user.id, instituteId: tenant.id, role: user.role, fullName: user.fullName };
}

export async function requireSession(tenantSlug: string): Promise<SessionContext> {
  const session = await getSessionContext(tenantSlug);
  if (!session) redirect('/login');
  return session;
}

export async function requireRole(tenantSlug: string, roles: readonly Role[]): Promise<SessionContext> {
  const session = await requireSession(tenantSlug);
  if (!roles.includes(session.role)) forbidden();
  return session;
}
