import 'server-only';

import { headers } from 'next/headers';

import { appRootDomain } from '@/lib/env';
import { parseHost } from './host';

/**
 * The tenant slug of the current request, from the Host header. Server actions use this instead of
 * a slug sent by the browser, which could name any institute.
 */
export async function currentTenantSlug(): Promise<string | null> {
  const target = parseHost((await headers()).get('host'), appRootDomain());
  return target.kind === 'tenant' ? target.slug : null;
}
