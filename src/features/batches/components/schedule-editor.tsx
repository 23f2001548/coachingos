'use client';

import { Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button, inputClass } from '@/components/ui';
import type { ScheduleSlot } from '../schedule';

const DAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** Weekly class times; submitted as JSON in the hidden `schedule` field. */
export function ScheduleEditor({ initial }: { initial: ScheduleSlot[] }) {
  const t = useTranslations('batches');
  const [slots, setSlots] = useState<ScheduleSlot[]>(initial);
  const update = (i: number, patch: Partial<ScheduleSlot>) => setSlots((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium text-fg-2">{t('form.schedule')}</legend>
      <input type="hidden" name="schedule" value={JSON.stringify(slots)} />
      {slots.map((slot, i) => (
        <div key={i} className="flex items-center gap-2">
          <select
            aria-label={t('form.day')}
            value={slot.day}
            onChange={(e) => update(i, { day: Number(e.target.value) as ScheduleSlot['day'] })}
            className={`${inputClass} w-24`}
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {t(`days.${d}`)}
              </option>
            ))}
          </select>
          <input
            type="time"
            aria-label={t('form.start')}
            value={slot.start}
            onChange={(e) => update(i, { start: e.target.value })}
            className={`${inputClass} w-32 font-mono`}
          />
          <span className="text-fg-3">–</span>
          <input
            type="time"
            aria-label={t('form.end')}
            value={slot.end}
            onChange={(e) => update(i, { end: e.target.value })}
            className={`${inputClass} w-32 font-mono`}
          />
          <Button type="button" variant="quiet" aria-label={t('form.removeTime')} title={t('form.removeTime')} className="px-3" onClick={() => setSlots((all) => all.filter((_, j) => j !== i))}>
            <X aria-hidden size={16} strokeWidth={1.5} />
          </Button>
        </div>
      ))}
      {slots.length < 14 ? (
        <Button type="button" variant="secondary" className="self-start" onClick={() => setSlots((all) => [...all, { day: 1, start: '16:00', end: '17:00' }])}>
          <Plus aria-hidden size={16} strokeWidth={1.5} />
          {t('form.addTime')}
        </Button>
      ) : null}
    </fieldset>
  );
}
