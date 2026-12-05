'use server';

import { redirect } from 'next/navigation';

import type { ActionResult } from '@/lib/action-result';
import { requireSession } from '@/lib/auth/session';
import { createServerSupabase } from '@/lib/supabase/server';
import { currentTenantSlug } from '@/lib/tenant/request';
import { setPasswordSchema } from './schemas';

export async function setPassword(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const slug = await currentTenantSlug();
  if (!slug) return { ok: false, error: 'auth.errors.generic' };
  await requireSession(slug);

  const parsed = setPasswordSchema.safeParse({
    password: String(formData.get('password') ?? ''),
    confirm: String(formData.get('confirm') ?? ''),
  });
  if (!parsed.success) {
    const mismatch = parsed.error.issues.some((i) => i.path[0] === 'confirm');
    return { ok: false, error: mismatch ? 'auth.setPassword.mismatch' : 'auth.setPassword.tooShort' };
  }

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: 'auth.errors.generic' };
  redirect('/dashboard');
}
