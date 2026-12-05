import { NextResponse, type NextRequest } from 'next/server';

import { confirmTenant } from '@/features/auth/confirm-tenant';
import { nextPathAfterConfirm, parseConfirmParams } from '@/features/auth/confirm-link';
import { createServerSupabase } from '@/lib/supabase/server';
import { currentTenantSlug } from '@/lib/tenant/request';

/**
 * Landing route for emailed invite / magic-link / recovery links:
 *   {slug}.ROOT/auth/confirm?token_hash=…&type=invite
 * Exchanges the token for a session cookie, checks the account belongs to this institute, then
 * sends invited users on to choose a password.
 */
export async function GET(request: NextRequest) {
  const slug = await currentTenantSlug();
  const link = parseConfirmParams(request.nextUrl.searchParams);
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  if (!slug || !link) return to('/login?error=link');

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.verifyOtp({ type: link.type, token_hash: link.tokenHash });
  if (error || !data.user) return to('/login?error=link');

  if (!(await confirmTenant(supabase, data.user.id, slug))) return to('/login?error=wrongInstitute');
  return to(nextPathAfterConfirm(link.type));
}
