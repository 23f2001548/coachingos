'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';

import { Button, FormMessage, inputClass } from '@/components/ui';
import type { StaffRole } from '@/lib/auth/roles';
import { changeRole, setActive } from '../actions';

type Props = { profileId: string; role: StaffRole; isActive: boolean; assignableRoles: readonly StaffRole[] };

/** Role change and activate/deactivate for one staff member; both require a reason (audited). */
export function StaffRowActions({ profileId, role, isActive, assignableRoles }: Props) {
  const t = useTranslations();
  const [roleState, roleAction, rolePending] = useActionState(changeRole, null);
  const [activeState, activeAction, activePending] = useActionState(setActive, null);

  return (
    <div className="flex flex-col gap-3">
      <form action={roleAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="profileId" value={profileId} />
        <label className="sr-only" htmlFor={`role-${profileId}`}>
          {t('staff.table.role')}
        </label>
        <select id={`role-${profileId}`} name="role" defaultValue={role} className={`${inputClass} sm:w-44`}>
          {assignableRoles.map((r) => (
            <option key={r} value={r}>
              {t(`roles.${r}`)}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor={`role-reason-${profileId}`}>
          {t('staff.actions.reason')}
        </label>
        <input
          id={`role-reason-${profileId}`}
          name="reason"
          required
          placeholder={t('staff.actions.reason')}
          className={`${inputClass} min-w-0 flex-1 sm:w-56 sm:flex-none`}
        />
        <Button type="submit" variant="secondary" disabled={rolePending}>
          {t('staff.actions.changeRole')}
        </Button>
      </form>

      <form action={activeAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="profileId" value={profileId} />
        <input type="hidden" name="active" value={String(!isActive)} />
        <label className="sr-only" htmlFor={`active-reason-${profileId}`}>
          {t('staff.actions.reason')}
        </label>
        <input
          id={`active-reason-${profileId}`}
          name="reason"
          required
          placeholder={t('staff.actions.reason')}
          className={`${inputClass} min-w-0 flex-1 sm:w-56 sm:flex-none`}
        />
        <Button type="submit" variant="secondary" disabled={activePending}>
          {isActive ? t('staff.actions.deactivate') : t('staff.actions.activate')}
        </Button>
      </form>

      {roleState && !roleState.ok ? <FormMessage kind="error">{t(roleState.error)}</FormMessage> : null}
      {activeState && !activeState.ok ? <FormMessage kind="error">{t(activeState.error)}</FormMessage> : null}
    </div>
  );
}
