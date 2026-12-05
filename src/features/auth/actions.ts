'use server';

import { redirect } from 'next/navigation';

import type { ActionResult } from '@/lib/action-result';
import { mapAuthError } from '@/lib/auth/errors';
import { normalizeIdentifier, type Identifier } from '@/lib/auth/identifier';
import { allowAuthAttempt } from '@/lib/auth/rate-limit';
import { checkTenantAccess } from '@/lib/auth/tenant-access';
import { clearDemoUser, demoStore, isDemoMode, setDemoUser } from '@/lib/demo/server';
import { DEMO_OTP, type DemoUser } from '@/lib/demo/store';
import { createServerSupabase } from '@/lib/supabase/server';
import { currentTenantSlug } from '@/lib/tenant/request';
import { confirmTenant, LOCAL_SIGN_OUT } from './confirm-tenant';

type Credentials = Exclude<Identifier, { type: 'invalid' }>;

function readIdentifier(formData: FormData): Credentials | null {
  const id = normalizeIdentifier(String(formData.get('identifier') ?? ''));
  return id.type === 'invalid' ? null : id;
}

export async function signInWithPassword(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const raw = String(formData.get('identifier') ?? '');
  const slug = await currentTenantSlug();
  if (!slug) return { ok: false, error: 'auth.errors.generic' };

  const id = readIdentifier(formData);
  if (!id) return { ok: false, error: 'auth.errors.invalidIdentifier', values: { identifier: raw } };
  const password = String(formData.get('password') ?? '');
  if (isDemoMode()) return demoSignIn(demoStore().signIn(id, password), slug, raw);
  if (!(await allowAuthAttempt('password', id.type === 'email' ? id.email : id.phone))) {
    return { ok: false, error: 'auth.errors.rateLimited', values: { identifier: raw } };
  }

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
  if (isDemoMode()) return { ok: true, message: 'auth.login.codeSent', values: { identifier: raw } };
  if (!(await allowAuthAttempt('otp_send', id.type === 'email' ? id.email : id.phone))) {
    return { ok: false, error: 'auth.errors.rateLimited', values: { identifier: raw } };
  }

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
  if (isDemoMode()) return demoSignIn(token === DEMO_OTP ? (demoStore().find(id) ?? null) : null, slug, raw);
  if (!(await allowAuthAttempt('otp_verify', id.type === 'email' ? id.email : id.phone))) {
    return { ok: false, error: 'auth.errors.rateLimited', values: { identifier: raw } };
  }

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

/** DEMO_MODE sign-in: same outcomes as the real flow, against the in-memory demo accounts. */
async function demoSignIn(user: DemoUser | null, slug: string, raw: string): Promise<ActionResult> {
  if (!user) return { ok: false, error: 'auth.errors.invalidCredentials', values: { identifier: raw } };
  const access = checkTenantAccess({ role: user.role, instituteSlug: user.slug, isActive: user.isActive }, slug);
  if (access !== 'ok') return { ok: false, error: 'auth.errors.wrongInstitute', values: { identifier: raw } };
  await setDemoUser(user.id);
  redirect('/dashboard');
}

export async function signOut(): Promise<void> {
  if (isDemoMode()) {
    await clearDemoUser();
    redirect('/login');
  }
  const supabase = await createServerSupabase();
  await supabase.auth.signOut(LOCAL_SIGN_OUT);
  redirect('/login');
}
