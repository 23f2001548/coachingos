import type { Role } from './roles';

export type TenantAccessProfile = { role: Role; instituteSlug: string | null; isActive: boolean };
export type TenantAccess = 'ok' | 'no-profile' | 'wrong-tenant';

/**
 * Decides whether a signed-in user may use the tenant on this subdomain. Users belong to exactly
 * one institute (PRD 6.1); the platform owner reaches tenants only via impersonation (M8).
 */
export function checkTenantAccess(profile: TenantAccessProfile | null, tenantSlug: string): TenantAccess {
  if (!profile || !profile.isActive) return 'no-profile';
  if (profile.role === 'platform_owner' || profile.instituteSlug !== tenantSlug) return 'wrong-tenant';
  return 'ok';
}
