import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

import { PageHeader, buttonClass } from '@/components/ui';
import { Seats } from '@/features/batches/components/seats';
import { listBatches } from '@/features/batches/queries';
import { formatSchedule } from '@/features/batches/schedule';
import { can } from '@/lib/auth/permissions';
import { requireSession } from '@/lib/auth/session';

export default async function BatchesPage({ params }: PageProps<'/t/[tenant]/batches'>) {
  const { tenant: slug } = await params;
  const session = await requireSession(slug);
  const batches = await listBatches(slug);
  const t = await getTranslations('batches');
  const dayNames = [1, 2, 3, 4, 5, 6, 7].map((d) => t(`days.${d}`));
  const canEdit = can(session.role, 'students.edit');

  const newButton = canEdit ? (
    <Link href="/batches/new" className={buttonClass()}>
      <Plus aria-hidden size={16} strokeWidth={1.5} />
      {t('new')}
    </Link>
  ) : null;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('title')} meta={t('count', { count: batches.length })}>
        {newButton}
      </PageHeader>

      {batches.length === 0 ? (
        <p className="text-fg-2">{t('empty')}</p>
      ) : (
        <div className="overflow-hidden rounded-card border border-line bg-surface shadow-sm">
          <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1.4fr)_minmax(0,1fr)_140px] gap-4 border-b border-line px-4 py-2.5 text-xs text-fg-3 md:grid">
            <span>{t('columns.batch')}</span>
            <span>{t('columns.schedule')}</span>
            <span>{t('columns.teachers')}</span>
            <span>{t('columns.seats')}</span>
          </div>
          <ul>
            {batches.map((b) => (
              <li key={b.id} className="border-b border-line last:border-b-0">
                <Link
                  href={`/batches/${b.id}`}
                  className="grid gap-x-4 gap-y-1 px-4 py-3 transition-colors duration-150 ease-out hover:bg-raised md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.4fr)_minmax(0,1fr)_140px] md:items-center"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium text-fg">{b.name}</span>
                    {b.subjects.length ? <span className="block truncate text-[13px] text-fg-3">{b.subjects.join(', ')}</span> : null}
                  </span>
                  <span className="font-mono text-[13px] text-fg-2">{b.schedule.length ? formatSchedule(b.schedule, dayNames) : t('noSchedule')}</span>
                  <span className="truncate text-sm text-fg-2">{b.teacherNames.length ? b.teacherNames.join(', ') : t('noTeacher')}</span>
                  <Seats enrolled={b.enrolledCount} capacity={b.capacity} fullLabel={t('full')} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
