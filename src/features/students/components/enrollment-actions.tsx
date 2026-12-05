'use client';

import { useTranslations } from 'next-intl';

import { Disclosure, Field, inputClass } from '@/components/ui';
import { endEnrollment, enrollStudent, transferStudent } from '../actions';
import { ActionForm } from './action-form';

export type BatchChoice = { id: string; name: string; full: boolean };

function BatchSelect({ id, name, label, batches }: { id: string; name: string; label: string; batches: BatchChoice[] }) {
  const t = useTranslations('batches');
  return (
    <Field label={label} htmlFor={id}>
      <select id={id} name={name} required className={inputClass}>
        {batches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.full ? `${b.name} · ${t('full')}` : b.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

function DateField({ id, label, today }: { id: string; label: string; today: string }) {
  return (
    <Field label={label} htmlFor={id}>
      <input id={id} name="on" type="date" required defaultValue={today} className={`${inputClass} font-mono`} />
    </Field>
  );
}

/** Full batches stay selectable: the server says "This batch is full" rather than the option vanishing. */
export function EnrollAction({ studentId, batches, today }: { studentId: string; batches: BatchChoice[]; today: string }) {
  const t = useTranslations('students.profile');
  return (
    <Disclosure summary={t('enroll')}>
      {batches.length === 0 ? (
        <p className="text-sm text-fg-3">{t('noBatchesToJoin')}</p>
      ) : (
        <ActionForm action={enrollStudent} submit={t('enrollSubmit')} hidden={{ studentId }}>
          <BatchSelect id="enroll-batch" name="batchId" label={t('batch')} batches={batches} />
          <DateField id="enroll-on" label={t('date')} today={today} />
        </ActionForm>
      )}
    </Disclosure>
  );
}

export function TransferAction({ studentId, fromBatchId, batches, today }: { studentId: string; fromBatchId: string; batches: BatchChoice[]; today: string }) {
  const t = useTranslations('students.profile');
  return (
    <Disclosure summary={t('transfer')}>
      {batches.length === 0 ? (
        <p className="text-sm text-fg-3">{t('noOtherBatches')}</p>
      ) : (
        <ActionForm action={transferStudent} submit={t('transferSubmit')} hidden={{ studentId, fromBatchId }}>
          <BatchSelect id={`transfer-${fromBatchId}`} name="toBatchId" label={t('transferTo')} batches={batches} />
          <DateField id={`transfer-on-${fromBatchId}`} label={t('date')} today={today} />
        </ActionForm>
      )}
    </Disclosure>
  );
}

export function EndAction({ studentId, batchId, today }: { studentId: string; batchId: string; today: string }) {
  const t = useTranslations('students.profile');
  return (
    <Disclosure summary={t('end')}>
      <ActionForm action={endEnrollment} submit={t('endSubmit')} hidden={{ studentId, batchId }}>
        <DateField id={`end-on-${batchId}`} label={t('date')} today={today} />
        <Field label={t('endReason')} htmlFor={`end-reason-${batchId}`}>
          <select id={`end-reason-${batchId}`} name="reason" className={inputClass}>
            <option value="left">{t('endReasons.left')}</option>
            <option value="completed">{t('endReasons.completed')}</option>
          </select>
        </Field>
      </ActionForm>
    </Disclosure>
  );
}
