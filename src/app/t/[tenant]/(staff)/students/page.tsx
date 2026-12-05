import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

import { PageHeader, buttonClass } from '@/components/ui';
import { listBatches } from '@/features/batches/queries';
import { RosterFilters } from '@/features/students/components/roster-filters';
import { StatusStamp } from '@/features/students/components/status-stamp';
import { listStudents } from '@/features/students/queries';
import { parseStudentFilters } from '@/features/students/schemas';
import { PAGE_SIZE, type StudentFilters } from '@/features/students/types';
import { can } from '@/lib/auth/permissions';
import { formatPhone } from '@/lib/phone';
import { requireSession } from '@/lib/auth/session';

const COLUMNS = 'sm:grid-cols-[112px_minmax(0,1.4fr)_minmax(0,1.4fr)_150px_96px]';

function pageHref(f: StudentFilters, page: number) {
  const sp = new URLSearchParams();
  if (f.q) sp.set('q', f.q);
  if (f.batchId) sp.set('batchId', f.batchId);
  if (f.status !== 'active') sp.set('status', f.status);
  if (page > 1) sp.set('page', String(page));
  const qs = sp.toString();
  return qs ? `/students?${qs}` : '/students';
}

export default async function StudentsPage({ params, searchParams }: PageProps<'/t/[tenant]/students'>) {
  const { tenant: slug } = await params;
  const session = await requireSession(slug);
  const filters = parseStudentFilters(await searchParams);
  const [{ rows, total }, batches] = await Promise.all([listStudents(slug, filters), listBatches(slug)]);
  const t = await getTranslations('students');
  const canEdit = can(session.role, 'students.edit');
  const filtered = Boolean(filters.q || filters.batchId || filters.status !== 'active');

  const from = total === 0 ? 0 : (filters.page - 1) * PAGE_SIZE + 1;
  const to = Math.min(filters.page * PAGE_SIZE, total);
  const pages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} meta={t('count', { count: total })}>
        {canEdit ? (
          <Link href="/students/new" className={buttonClass()}>
            <Plus aria-hidden size={16} strokeWidth={1.5} />
            {t('add')}
          </Link>
        ) : null}
      </PageHeader>

      <RosterFilters filters={filters} batches={batches.map((b) => ({ id: b.id, name: b.name }))} />

      {rows.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-card border border-line bg-surface px-5 py-10 shadow-sm">
          <p className="text-fg-2">{filtered ? t('noMatch') : t('empty')}</p>
          {filtered ? (
            <Link href="/students" className={buttonClass('secondary')}>
              {t('clear')}
            </Link>
          ) : canEdit ? (
            <Link href="/students/new" className={buttonClass()}>
              {t('add')}
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="overflow-hidden rounded-card border border-line bg-surface shadow-sm">
          <div className={`hidden gap-4 border-b border-line px-4 py-2.5 text-xs text-fg-3 sm:grid ${COLUMNS}`}>
            <span>{t('columns.roll')}</span>
            <span>{t('columns.name')}</span>
            <span>{t('columns.batches')}</span>
            <span>{t('columns.guardianPhone')}</span>
            <span>{t('columns.status')}</span>
          </div>
          <ul>
            {rows.map((s) => (
              <li key={s.id} className="border-b border-line last:border-b-0">
                <Link
                  href={`/students/${s.id}`}
                  className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 px-4 py-2.5 transition-colors duration-150 ease-out hover:bg-raised sm:min-h-11 sm:py-1.5 ${COLUMNS}`}
                >
                  <span className="order-3 col-span-2 truncate font-mono text-[13px] text-fg-3 sm:order-none sm:col-span-1 sm:text-fg-2">
                    {s.rollNumber}
                    <span className="sm:hidden">{s.batchNames.length ? ` · ${s.batchNames.join(', ')}` : ''}</span>
                  </span>
                  <span className="order-1 truncate text-[15px] text-fg sm:order-none">{s.fullName}</span>
                  <span className="hidden truncate text-sm text-fg-2 sm:block">{s.batchNames.join(', ')}</span>
                  <span className="hidden font-mono text-[13px] text-fg-2 sm:block">{s.primaryGuardianPhone ? formatPhone(s.primaryGuardianPhone) : null}</span>
                  <span className="order-2 justify-self-end sm:order-none sm:justify-self-start">
                    <StatusStamp status={s.status} label={t(`status.${s.status}`)} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {pages > 1 ? (
        <nav aria-label={t('title')} className="flex items-center justify-between gap-4">
          <span className="font-mono text-[13px] text-fg-3">{t('pagination.range', { from, to, total })}</span>
          <span className="flex gap-2">
            {filters.page > 1 ? (
              <Link href={pageHref(filters, filters.page - 1)} className={buttonClass('secondary')}>
                {t('pagination.previous')}
              </Link>
            ) : null}
            {filters.page < pages ? (
              <Link href={pageHref(filters, filters.page + 1)} className={buttonClass('secondary')}>
                {t('pagination.next')}
              </Link>
            ) : null}
          </span>
        </nav>
      ) : null}
    </div>
  );
}
