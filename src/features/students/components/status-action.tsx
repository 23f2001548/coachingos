'use client';

import { useTranslations } from 'next-intl';

import { Disclosure, Field, inputClass } from '@/components/ui';
import { changeStudentStatus } from '../actions';
import { STUDENT_STATUSES, type StudentStatus } from '../types';
import { ActionForm } from './action-form';

/** Leaving "active" closes the student's open enrollments, so the change always carries a reason. */
export function StatusAction({ studentId, current }: { studentId: string; current: StudentStatus }) {
  const t = useTranslations('students');
  return (
    <Disclosure summary={t('profile.changeStatus')}>
      <ActionForm action={changeStudentStatus} submit={t('profile.statusSubmit')} hidden={{ studentId }}>
        <Field label={t('profile.newStatus')} htmlFor="new-status">
          <select id="new-status" name="status" className={inputClass}>
            {STUDENT_STATUSES.filter((s) => s !== current).map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('profile.reason')} htmlFor="status-reason">
          <input id="status-reason" name="reason" required minLength={3} maxLength={200} className={inputClass} />
        </Field>
      </ActionForm>
    </Disclosure>
  );
}
