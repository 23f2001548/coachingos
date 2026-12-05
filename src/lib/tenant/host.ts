/**
 * Maps an incoming Host header to what the app should serve (roadmap A5):
 *   {slug}.ROOT → tenant, admin.ROOT → platform panel, ROOT / www.ROOT → marketing.
 * Kept free of Next.js imports so it can be unit-tested and reused by the proxy.
 */

/** Must stay identical to the `institutes_slug_format` constraint in supabase/migrations. */
export const RESERVED_SUBDOMAINS = ['www', 'admin', 'app', 'api', 'auth', 'mail', 'static', 'assets'] as const;

/** Same pattern as the database constraint: 3–32 chars, lowercase letters, digits, inner hyphens. */
export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;

export type HostTarget =
  | { kind: 'marketing' }
  | { kind: 'platform' }
  | { kind: 'tenant'; slug: string }
  | { kind: 'invalid' };

export type RewriteDecision =
  | { type: 'rewrite'; pathname: string }
  | { type: 'next' }
  | { type: 'not-found' };

const TENANT_PREFIX = '/t';
const PLATFORM_PREFIX = '/platform';

/** Lower-cases and drops a trailing dot (FQDN form). */
function normalize(host: string): string {
  return host.trim().toLowerCase().replace(/\.$/, '');
}

function stripPort(host: string): string {
  return host.replace(/:\d+$/, '');
}

export function parseHost(host: string | null, rootDomain: string): HostTarget {
  if (!host) return { kind: 'invalid' };
  const root = normalize(rootDomain);
  let h = normalize(host);

  // Compare with or without port: production roots have no port, local dev roots do.
  const rootHasPort = /:\d+$/.test(root);
  if (!rootHasPort) h = stripPort(h);

  if (h === root || h === `www.${root}`) return { kind: 'marketing' };
  if (h === `admin.${root}`) return { kind: 'platform' };

  const suffix = `.${root}`;
  if (!h.endsWith(suffix)) return { kind: 'invalid' };

  const sub = h.slice(0, -suffix.length);
  if (sub.includes('.')) return { kind: 'invalid' };
  if ((RESERVED_SUBDOMAINS as readonly string[]).includes(sub)) return { kind: 'invalid' };
  if (!SLUG_PATTERN.test(sub)) return { kind: 'invalid' };

  return { kind: 'tenant', slug: sub };
}

function isUnder(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function join(prefix: string, pathname: string): string {
  return pathname === '/' ? prefix : `${prefix}${pathname}`;
}

export function resolveRewrite(pathname: string, target: HostTarget): RewriteDecision {
  switch (target.kind) {
    case 'tenant':
      return { type: 'rewrite', pathname: join(`${TENANT_PREFIX}/${target.slug}`, pathname) };
    case 'platform':
      return { type: 'rewrite', pathname: join(PLATFORM_PREFIX, pathname) };
    case 'marketing':
      // Internal route trees must never be reachable directly (no path-based tenant spoofing).
      if (isUnder(pathname, TENANT_PREFIX) || isUnder(pathname, PLATFORM_PREFIX)) return { type: 'not-found' };
      return { type: 'next' };
    case 'invalid':
      return { type: 'not-found' };
  }
}

/** Public origin of a tenant, e.g. https://abc.yourapp.com (http for local *.localhost dev). */
export function tenantOrigin(slug: string, rootDomain: string): string {
  const scheme = /^localhost(:\d+)?$/.test(rootDomain) ? 'http' : 'https';
  return `${scheme}://${slug}.${rootDomain}`;
}
