'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';

import { Button, Field, FormMessage, inputClass } from '@/components/ui';
import { saveBatch } from '../actions';
import type { BatchDetail } from '../types';
import { ScheduleEditor } from './schedule-editor';

type Props = { batch: BatchDetail | null; teachers: { id: string; fullName: string }[] };

/** Create (batch = null) or edit a batch. */
export function BatchForm({ batch, teachers }: Props) {
  const t = useTranslations();
  const [state, action, pending] = useActionState(saveBatch, null);
  const values = state && !state.ok ? state.values : undefined;

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="batchId" value={batch?.id ?? ''} />
      <Field label={t('batches.form.name')} htmlFor="batch-name">
        <input id="batch-name" name="name" required minLength={2} maxLength={80} defaultValue={values?.name ?? batch?.name} className={inputClass} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('batches.form.subjects')} htmlFor="batch-subjects">
          <input
            id="batch-subjects"
            name="subjects"
            defaultValue={values?.subjects ?? batch?.subjects.join(', ')}
            aria-describedby="batch-subjects-hint"
            className={inputClass}
          />
          <span id="batch-subjects-hint" className="text-xs text-fg-3">
            {t('batches.form.subjectsHint')}
          </span>
        </Field>
        <Field label={t('batches.form.capacity')} htmlFor="batch-capacity">
          <input
            id="batch-capacity"
            name="capacity"
            type="number"
            min={1}
            max={500}
            inputMode="numeric"
            defaultValue={values?.capacity ?? batch?.capacity ?? ''}
            aria-describedby="batch-capacity-hint"
            className={`${inputClass} font-mono`}
          />
          <span id="batch-capacity-hint" className="text-xs text-fg-3">
            {t('batches.form.capacityHint')}
          </span>
        </Field>
      </div>

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1.5 text-sm font-medium text-fg-2">{t('batches.form.teachers')}</legend>
        {teachers.length === 0 ? <p className="text-sm text-fg-3">{t('batches.form.noTeachers')}</p> : null}
        {teachers.map((teacher) => (
          <label key={teacher.id} className="flex min-h-11 items-center gap-2.5 text-[15px] text-fg md:min-h-9 md:text-sm">
            <input
              type="checkbox"
              name="teacherIds"
              value={teacher.id}
              defaultChecked={values ? values.teacherIds.split(',').includes(teacher.id) : batch?.teacherIds.includes(teacher.id)}
              className="size-4 accent-[var(--accent)]"
            />
            {teacher.fullName}
          </label>
        ))}
      </fieldset>

      <ScheduleEditor initial={batch?.schedule ?? []} />

      {state && !state.ok ? <FormMessage kind="error">{t(state.error)}</FormMessage> : null}
      {state?.ok && state.message ? <FormMessage kind="success">{t(state.message)}</FormMessage> : null}
      <Button type="submit" disabled={pending} className="self-start">
        {batch ? t('batches.form.save') : t('batches.form.create')}
      </Button>
    </form>
  );
}
