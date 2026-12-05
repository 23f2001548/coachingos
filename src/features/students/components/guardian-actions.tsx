'use client';

import { useTranslations } from 'next-intl';

import { Disclosure, Field, inputClass } from '@/components/ui';
import { linkGuardian, unlinkGuardian } from '../actions';
import { GUARDIAN_RELATIONS } from '../types';
import { ActionForm } from './action-form';

/** Links a guardian by phone; a phone already on file links the existing guardian (siblings share one). */
export function AddGuardianAction({ studentId }: { studentId: string }) {
  const t = useTranslations('students');
  return (
    <Disclosure summary={t('profile.addGuardian')}>
      <ActionForm action={linkGuardian} submit={t('profile.addGuardian')} hidden={{ studentId }}>
        <Field label={t('form.guardianName')} htmlFor="guardian-name">
          <input id="guardian-name" name="fullName" required minLength={2} maxLength={100} className={inputClass} />
        </Field>
        <Field label={t('form.guardianPhone')} htmlFor="guardian-phone">
          <input id="guardian-phone" name="phone" type="tel" inputMode="tel" required className={`${inputClass} font-mono`} />
        </Field>
        <Field label={t('form.relation')} htmlFor="guardian-relation">
          <select id="guardian-relation" name="relation" defaultValue="guardian" className={inputClass}>
            {GUARDIAN_RELATIONS.map((r) => (
              <option key={r} value={r}>
                {t(`form.relations.${r}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('form.email')} htmlFor="guardian-email">
          <input id="guardian-email" name="email" type="email" className={inputClass} />
        </Field>
        <label className="flex min-h-11 items-center gap-2 text-sm text-fg-2 sm:col-span-2 md:min-h-9">
          <input type="checkbox" name="isPrimary" className="size-4 accent-[var(--accent)]" />
          {t('profile.makePrimary')}
        </label>
      </ActionForm>
    </Disclosure>
  );
}

export function RemoveGuardianAction({ studentId, guardianId }: { studentId: string; guardianId: string }) {
  const t = useTranslations('students.profile');
  return <ActionForm action={unlinkGuardian} submit={t('remove')} variant="quiet" hidden={{ studentId, guardianId }} />;
}
