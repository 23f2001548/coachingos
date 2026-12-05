'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useActionState } from 'react';

import { Button, Field, FormMessage, buttonClass, inputClass } from '@/components/ui';
import { createStudent, updateStudent } from '../actions';
import { GENDERS, GUARDIAN_RELATIONS, type StudentDetail } from '../types';

type BatchOption = { id: string; name: string; full: boolean };

type Props =
  | { mode: 'create'; today: string; batches: BatchOption[] }
  | { mode: 'edit'; student: StudentDetail };

/** Add a student with their guardian(s), or edit the student's own fields. */
export function StudentForm(props: Props) {
  const t = useTranslations();
  const [state, action, pending] = useActionState(props.mode === 'create' ? createStudent : updateStudent, null);
  const values = state && !state.ok ? state.values : undefined;
  const student = props.mode === 'edit' ? props.student : null;
  const v = (key: string, fallback?: string | null) => values?.[key] ?? fallback ?? '';

  return (
    <form action={action} className="flex flex-col gap-8">
      {student ? <input type="hidden" name="studentId" value={student.id} /> : null}

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-4 text-base font-medium text-fg">{t('students.form.student')}</legend>
        <div className="sm:col-span-2">
          <Field label={t('students.form.fullName')} htmlFor="fullName">
            <input id="fullName" name="fullName" required minLength={2} maxLength={100} defaultValue={v('fullName', student?.fullName)} className={inputClass} />
          </Field>
        </div>
        <Field label={t('students.form.dateOfBirth')} htmlFor="dateOfBirth">
          <input id="dateOfBirth" name="dateOfBirth" type="date" defaultValue={v('dateOfBirth', student?.dateOfBirth)} className={`${inputClass} font-mono`} />
        </Field>
        <Field label={t('students.form.gender')} htmlFor="gender">
          <select id="gender" name="gender" defaultValue={v('gender', student?.gender)} className={inputClass}>
            <option value="">{t('students.form.genders.unspecified')}</option>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {t(`students.form.genders.${g}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('students.form.phone')} htmlFor="phone">
          <input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={v('phone', student?.phone)} className={`${inputClass} font-mono`} />
        </Field>
        <Field label={t('students.form.admissionDate')} htmlFor="admissionDate">
          <input
            id="admissionDate"
            name="admissionDate"
            type="date"
            required
            defaultValue={v('admissionDate', student?.admissionDate ?? (props.mode === 'create' ? props.today : null))}
            className={`${inputClass} font-mono`}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label={t('students.form.address')} htmlFor="address">
            <textarea id="address" name="address" rows={2} maxLength={300} defaultValue={v('address', student?.address)} className={`${inputClass} py-2.5`} />
          </Field>
        </div>
      </fieldset>

      {props.mode === 'create' ? (
        <>
          <GuardianFields index={0} legend={t('students.form.guardian')} values={values} />
          <details open={Boolean(values?.['guardians.1.fullName'] || values?.['guardians.1.phone'])} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center text-[15px] font-medium text-fg-2 hover:text-fg [&::-webkit-details-marker]:hidden">
              {t('students.form.secondGuardian')}
            </summary>
            <div className="pt-4">
              <GuardianFields index={1} values={values} />
            </div>
          </details>
          <Field label={t('students.form.firstBatch')} htmlFor="batchId">
            <select id="batchId" name="batchId" defaultValue={v('batchId')} className={`${inputClass} sm:max-w-sm`}>
              <option value="">{t('students.form.noBatch')}</option>
              {props.batches.map((b) => (
                <option key={b.id} value={b.id} disabled={b.full}>
                  {b.full ? `${b.name} · ${t('batches.full')}` : b.name}
                </option>
              ))}
            </select>
          </Field>
        </>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {props.mode === 'create' ? t('students.form.create') : t('students.form.save')}
        </Button>
        <Link href={student ? `/students/${student.id}` : '/students'} className={buttonClass('quiet')}>
          {t('students.form.cancel')}
        </Link>
        {state && !state.ok ? <FormMessage kind="error">{t(state.error)}</FormMessage> : null}
      </div>
    </form>
  );
}

/** One guardian block. The first is always the primary guardian. */
function GuardianFields({ index, legend, values }: { index: number; legend?: string; values?: Record<string, string> }) {
  const t = useTranslations('students.form');
  const name = (f: string) => `guardians.${index}.${f}`;
  const id = (f: string) => `guardian-${index}-${f}`;
  return (
    <fieldset className="grid gap-5 sm:grid-cols-2">
      {legend ? <legend className="mb-4 text-base font-medium text-fg">{legend}</legend> : null}
      {index === 0 ? <input type="hidden" name={name('isPrimary')} value="on" /> : null}
      <Field label={t('guardianName')} htmlFor={id('fullName')}>
        <input id={id('fullName')} name={name('fullName')} required={index === 0} maxLength={100} defaultValue={values?.[name('fullName')]} className={inputClass} />
      </Field>
      <Field label={t('guardianPhone')} htmlFor={id('phone')}>
        <input
          id={id('phone')}
          name={name('phone')}
          type="tel"
          inputMode="tel"
          required={index === 0}
          defaultValue={values?.[name('phone')]}
          className={`${inputClass} font-mono`}
        />
      </Field>
      <Field label={t('relation')} htmlFor={id('relation')}>
        <select id={id('relation')} name={name('relation')} defaultValue={values?.[name('relation')] ?? (index === 0 ? 'mother' : 'father')} className={inputClass}>
          {GUARDIAN_RELATIONS.map((r) => (
            <option key={r} value={r}>
              {t(`relations.${r}`)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('email')} htmlFor={id('email')}>
        <input id={id('email')} name={name('email')} type="email" defaultValue={values?.[name('email')]} className={inputClass} />
      </Field>
    </fieldset>
  );
}
