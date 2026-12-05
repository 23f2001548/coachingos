'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';

import { Button, Field, FormMessage, inputClass } from '@/components/ui';
import type { StaffRole } from '@/lib/auth/roles';
import { inviteStaff } from '../actions';

export function InviteStaffForm({ assignableRoles }: { assignableRoles: readonly StaffRole[] }) {
  const t = useTranslations();
  const [state, action, pending] = useActionState(inviteStaff, null);
  const values = state && !state.ok ? state.values : undefined;

  return (
    <form action={action} className="flex w-full max-w-[480px] flex-col gap-4 rounded-card border border-line bg-surface p-5 shadow-sm">
      <h2 className="text-base font-medium text-fg">{t('staff.invite.title')}</h2>
      <Field label={t('staff.invite.fullName')} htmlFor="invite-name">
        <input id="invite-name" name="fullName" required minLength={2} maxLength={100} defaultValue={values?.fullName} className={inputClass} />
      </Field>
      <Field label={t('staff.invite.identifier')} htmlFor="invite-identifier">
        <input
          id="invite-identifier"
          name="identifier"
          required
          inputMode="email"
          defaultValue={values?.identifier}
          className={inputClass}
        />
      </Field>
      <Field label={t('staff.invite.role')} htmlFor="invite-role">
        <select id="invite-role" name="role" defaultValue={values?.role ?? 'teacher'} className={inputClass}>
          {assignableRoles.map((r) => (
            <option key={r} value={r}>
              {t(`roles.${r}`)}
            </option>
          ))}
        </select>
      </Field>
      {state && !state.ok ? <FormMessage kind="error">{t(state.error)}</FormMessage> : null}
      {state?.ok && state.message ? <FormMessage kind="success">{t(state.message)}</FormMessage> : null}
      <Button type="submit" disabled={pending}>
        {t('staff.invite.submit')}
      </Button>
    </form>
  );
}
