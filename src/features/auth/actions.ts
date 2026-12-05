'use server';

import type { SupabaseClient } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';

import type { ActionResult } from '@/lib/action-result';
import { mapAuthError } from '@/lib/auth/errors';
import { normalizeIdentifier, type Identifier } from '@/lib/auth/identifier';
import { checkTenantAccess } from '@/lib/auth/tenant-access';
import type { Database } from '@/lib/supabase/database.types';
import { createServerSupabase } from '@/lib/supabase/server';
import { currentTenantSlug } from '@/lib/tenant/request';

type Credentials = Exclude<Identifier, { type: 'invalid' }>;

function readIdentifier(formData: FormData): Credentials | null {
  const id = normalizeIdentifier(String(formData.get('identifier') ?? ''));
  return id.type === 'invalid' ? null : id;
}

/** Signs the user out again unless their profile belongs to this subdomain's institute (Review Focus 1). */
async function confirmTenant(supabase: SupabaseClient<Database>, userId: string, slug: string): Promise<boolean> {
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
  await supabase.auth.signOut();
  return false;
}

export async function signInWithPassword(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const raw = String(formData.get('identifier') ?? '');
  const slug = await currentTenantSlug();
  if (!slug) return { ok: false, error: 'auth.errors.generic' };

  const id = readIdentifier(formData);
  if (!id) return { ok: false, error: 'auth.errors.invalidIdentifier', values: { identifier: raw } };
  const password = String(formData.get('password') ?? '');

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signInWithPassword(
    id.type === 'email' ? { email: id.email, password } : { phone: id.phone, password },
  );
  if (error || !data.user) return { ok: false, error: mapAuthError(error), values: { identifier: raw } };

  if (!(await confirmTenant(supabase, data.user.id, slug))) {
    return { ok: false, error: 'auth.errors.wrongInstitute', values: { identifier: raw } };
  }
  redirect('/dashboard');
}

export async function requestOtp(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const raw = String(formData.get('identifier') ?? '');
  const id = readIdentifier(formData);
  if (!id) return { ok: false, error: 'auth.errors.invalidIdentifier', values: { identifier: raw } };

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithOtp(
    id.type === 'email'
      ? { email: id.email, options: { shouldCreateUser: false } }
      : { phone: id.phone, options: { shouldCreateUser: false } },
  );

  // Unknown accounts look the same as known ones (no account enumeration); only rate limits surface.
  const key = error ? mapAuthError(error) : null;
  if (key === 'auth.errors.rateLimited') return { ok: false, error: key, values: { identifier: raw } };
  return { ok: true, message: 'auth.login.codeSent', values: { identifier: raw } };
}

export async function verifyOtp(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const raw = String(formData.get('identifier') ?? '');
  const slug = await currentTenantSlug();
  if (!slug) return { ok: false, error: 'auth.errors.generic' };

  const id = readIdentifier(formData);
  if (!id) return { ok: false, error: 'auth.errors.invalidIdentifier', values: { identifier: raw } };
  const token = String(formData.get('token') ?? '').trim();

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.verifyOtp(
    id.type === 'email' ? { email: id.email, token, type: 'email' } : { phone: id.phone, token, type: 'sms' },
  );
  if (error || !data.user) {
    return { ok: false, error: error?.code === 'otp_expired' ? 'auth.errors.otpExpired' : mapAuthError(error), values: { identifier: raw } };
  }

  if (!(await confirmTenant(supabase, data.user.id, slug))) {
    return { ok: false, error: 'auth.errors.wrongInstitute', values: { identifier: raw } };
  }
  redirect('/dashboard');
}

export async function signOut(): Promise<void> {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect('/login');
}
