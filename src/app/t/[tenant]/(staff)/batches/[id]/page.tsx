import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { PageHeader } from '@/components/ui';
import { BatchForm } from '@/features/batches/components/batch-form';
import { Seats } from '@/features/batches/components/seats';
import { getBatch, listTeachers } from '@/features/batches/queries';
import { formatSchedule } from '@/features/batches/schedule';
import { can } from '@/lib/auth/permissions';
import { requireSession } from '@/lib/auth/session';

export default async function BatchPage({ params }: PageProps<'/t/[tenant]/batches/[id]'>) {
  const { tenant: slug, id } = await params;
  const session = await requireSession(slug);
  const batch = await getBatch(slug, id);
  if (!batch) notFound();

  const t = await getTranslations('batches');
  const dayNames = [1, 2, 3, 4, 5, 6, 7].map((d) => t(`days.${d}`));
  const canEdit = can(session.role, 'students.edit');
  const teachers = canEdit ? await listTeachers(slug) : [];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={batch.name}
        meta={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono">{batch.schedule.length ? formatSchedule(batch.schedule, dayNames) : t('noSchedule')}</span>
            <Seats enrolled={batch.enrolledCount} capacity={batch.capacity} fullLabel={t('full')} />
          </span>
        }
      />

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-medium text-fg">{t('roster')}</h2>
        {batch.roster.length === 0 ? (
          <p className="text-fg-2">{t('rosterEmpty')}</p>
        ) : (
          <ul className="overflow-hidden rounded-card border border-line bg-surface shadow-sm">
            {batch.roster.map((r) => (
              <li key={r.studentId} className="border-b border-line last:border-b-0">
                <Link
                  href={`/students/${r.studentId}`}
                  className="grid min-h-11 grid-cols-[96px_minmax(0,1fr)_auto] items-center gap-4 px-4 py-2 transition-colors duration-150 ease-out hover:bg-raised"
                >
                  <span className="font-mono text-[13px] text-fg-2">{r.rollNumber}</span>
                  <span className="truncate text-[15px] text-fg">{r.fullName}</span>
                  <span className="font-mono text-[13px] text-fg-3">
                    {t('since')} {r.startedOn}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {canEdit ? (
        <details className="group max-w-2xl rounded-card border border-line bg-surface shadow-sm">
          <summary className="flex min-h-12 cursor-pointer list-none items-center px-5 text-[15px] font-medium text-fg transition-colors duration-150 ease-out hover:bg-raised group-open:border-b group-open:border-line [&::-webkit-details-marker]:hidden">
            {t('edit')}
          </summary>
          <div className="p-5 sm:p-6">
            <BatchForm batch={batch} teachers={teachers} />
          </div>
        </details>
      ) : null}
    </div>
  );
}
