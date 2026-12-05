'use server';

import { refresh } from 'next/cache';

import type { ActionResult } from '@/lib/action-result';
import { normalizeIdentifier } from '@/lib/auth/identifier';
import { requireRole } from '@/lib/auth/session';
import { appRootDomain } from '@/lib/env';
import { demoStore, isDemoMode } from '@/lib/demo/server';
import type { DemoError } from '@/lib/demo/store';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';
import { tenantOrigin } from '@/lib/tenant/host';
import { currentTenantSlug } from '@/lib/tenant/request';
import { inviteStaffSchema, reasonSchema, staffRoleSchema } from './schemas';

const MANAGERS = ['owner', 'admin'] as const;

/** Maps the membership RPC error contract (supabase/migrations/20261205000400) to message keys. */
function mapMembershipError(message: string | undefined): string {
  switch (message) {
    case 'forbidden':
      return 'staff.errors.forbidden';
    case 'last_owner':
      return 'staff.errors.lastOwner';
    case 'reason_required':
      return 'staff.errors.reasonRequired';
    case 'invalid_role':
      return 'staff.errors.invalidRole';
    default:
      return 'staff.errors.generic';
  }
}

const DEMO_ERRORS: Record<DemoError, string> = {
  forbidden: 'staff.errors.forbidden',
  last_owner: 'staff.errors.lastOwner',
  reason_required: 'staff.errors.reasonRequired',
  invalid_role: 'staff.errors.invalidRole',
  already_exists: 'staff.errors.alreadyExists',
};

async function managerSession() {
  const slug = await currentTenantSlug();
  if (!slug) throw new Error('Staff actions are only available on an institute subdomain');
  return { slug, session: await requireRole(slug, MANAGERS) };
}

export async function inviteStaff(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { slug, session } = await managerSession();
  const values = {
    fullName: String(formData.get('fullName') ?? ''),
    identifier: String(formData.get('identifier') ?? ''),
    role: String(formData.get('role') ?? ''),
  };
  const parsed = inviteStaffSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: 'staff.errors.invalidInput', values };
  if (parsed.data.role === 'owner' && session.role !== 'owner') return { ok: false, error: 'staff.errors.forbidden', values };

  const id = normalizeIdentifier(parsed.data.identifier);
  if (id.type === 'invalid') return { ok: false, error: 'staff.errors.invalidInput', values };

  if (isDemoMode()) {
    const err = demoStore().invite(session.userId, { fullName: parsed.data.fullName, identifier: id, role: parsed.data.role });
    if (err) return { ok: false, error: DEMO_ERRORS[err], values };
    refresh();
    return { ok: true, message: 'staff.invite.success' };
  }

  const admin = createAdminSupabase();
  const created =
    id.type === 'email'
      ? await admin.auth.admin.inviteUserByEmail(id.email, {
          redirectTo: `${tenantOrigin(slug, appRootDomain())}/auth/confirm`,
        })
      : await admin.auth.admin.createUser({ phone: id.phone, phone_confirm: true });

  if (created.error || !created.data.user) {
    const exists = created.error?.status === 422 || /exists|registered/i.test(created.error?.message ?? '');
    return { ok: false, error: exists ? 'staff.errors.alreadyExists' : 'staff.errors.generic', values };
  }
  const userId = created.data.user.id;

  const { error: profileError } = await admin.from('profiles').insert({
    id: userId,
    institute_id: session.instituteId,
    role: parsed.data.role,
    full_name: parsed.data.fullName,
    email: id.type === 'email' ? id.email : null,
    phone: id.type === 'phone' ? id.phone : null,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(userId); // don't leave an auth user with no profile behind
    return { ok: false, error: 'staff.errors.generic', values };
  }

  await admin.from('audit_logs').insert({
    institute_id: session.instituteId,
    actor_id: session.userId,
    action: 'member.invited',
    entity_type: 'profile',
    entity_id: userId,
    after: { role: parsed.data.role, ...(id.type === 'email' ? { email: id.email } : { phone: id.phone }) },
  });

  refresh();
  return { ok: true, message: 'staff.invite.success' };
}

export async function changeRole(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { session } = await managerSession();
  const role = staffRoleSchema.safeParse(formData.get('role'));
  const reason = reasonSchema.safeParse(formData.get('reason') ?? '');
  if (!role.success) return { ok: false, error: 'staff.errors.invalidRole' };
  if (!reason.success) return { ok: false, error: 'staff.errors.reasonRequired' };

  if (isDemoMode()) {
    const err = demoStore().changeRole(session.userId, String(formData.get('profileId') ?? ''), role.data, reason.data);
    if (err) return { ok: false, error: DEMO_ERRORS[err] };
    refresh();
    return { ok: true };
  }

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('change_member_role', {
    p_profile_id: String(formData.get('profileId') ?? ''),
    p_new_role: role.data,
    p_reason: reason.data,
  });
  if (error) return { ok: false, error: mapMembershipError(error.message) };
  refresh();
  return { ok: true };
}

export async function setActive(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { session } = await managerSession();
  const reason = reasonSchema.safeParse(formData.get('reason') ?? '');
  if (!reason.success) return { ok: false, error: 'staff.errors.reasonRequired' };

  if (isDemoMode()) {
    const err = demoStore().setActive(
      session.userId,
      String(formData.get('profileId') ?? ''),
      formData.get('active') === 'true',
      reason.data,
    );
    if (err) return { ok: false, error: DEMO_ERRORS[err] };
    refresh();
    return { ok: true };
  }

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('set_member_active', {
    p_profile_id: String(formData.get('profileId') ?? ''),
    p_active: formData.get('active') === 'true',
    p_reason: reason.data,
  });
  if (error) return { ok: false, error: mapMembershipError(error.message) };
  refresh();
  return { ok: true };
}
