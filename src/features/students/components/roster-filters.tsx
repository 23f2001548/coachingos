'use client';

import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button, inputClass } from '@/components/ui';
import type { StudentFilters } from '../types';

type Props = { filters: StudentFilters; batches: { id: string; name: string }[] };

/** A plain GET form: works without JS, and the URL carries the filters. Selects apply on change. */
export function RosterFilters({ filters, batches }: Props) {
  const t = useTranslations('students');
  const submitOnChange = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();

  return (
    <form method="get" role="search" className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <label className="relative min-w-0 flex-1 sm:min-w-64">
        <span className="sr-only">{t('search')}</span>
        <Search aria-hidden size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-3" />
        <input type="search" name="q" defaultValue={filters.q} placeholder={t('search')} className={`${inputClass} pl-9`} />
      </label>
      <label className="sm:w-56">
        <span className="sr-only">{t('columns.batches')}</span>
        <select name="batchId" defaultValue={filters.batchId ?? ''} onChange={submitOnChange} className={inputClass}>
          <option value="">{t('allBatches')}</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      <label className="sm:w-40">
        <span className="sr-only">{t('columns.status')}</span>
        <select name="status" defaultValue={filters.status} onChange={submitOnChange} className={inputClass}>
          {(['active', 'inactive', 'alumni', 'all'] as const).map((s) => (
            <option key={s} value={s}>
              {t(`status.${s}`)}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit" variant="secondary">
        {t('apply')}
      </Button>
    </form>
  );
}
