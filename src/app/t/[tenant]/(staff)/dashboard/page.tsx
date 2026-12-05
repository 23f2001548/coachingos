import { getFormatter, getTranslations } from 'next-intl/server';
import { io } from 'next/cache';

import { PageHeader } from '@/components/ui';
import { loadStaff } from '@/features/staff/queries';
import { recordCounts } from '@/features/students/queries';
import { can } from '@/lib/auth/permissions';
import { requireSession } from '@/lib/auth/session';

export default async function DashboardPage({ params }: PageProps<'/t/[tenant]/dashboard'>) {
  const { tenant: slug } = await params;
  const session = await requireSession(slug);
  const t = await getTranslations('dashboard');
  const format = await getFormatter();

  await io(); // the date is per request, never part of a prerendered shell
  const today = format.dateTime(new Date(), { dateStyle: 'full', timeZone: 'Asia/Kolkata' });

  // Teachers' figures cover only their own batches (RLS / the demo filter); managers also see staff.
  const records = can(session.role, 'students.view') ? await recordCounts(slug) : null;
  const staff = can(session.role, 'staff.manage') ? await loadStaff(slug) : null;
  const stats = [
    ...(records
      ? [
          { label: t('activeStudents'), value: records.activeStudents },
          { label: t('batches'), value: records.batches },
        ]
      : []),
    ...(staff
      ? [
          { label: t('activeStaff'), value: staff.filter((s) => s.isActive).length },
          { label: t('teachers'), value: staff.filter((s) => s.isActive && s.role === 'teacher').length },
          { label: t('inactiveStaff'), value: staff.filter((s) => !s.isActive).length },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('title')} meta={today} />
      {stats.length > 0 ? (
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5 shadow-sm">
              <dt className="text-sm text-fg-2">{s.label}</dt>
              <dd className="font-mono text-[28px] font-medium leading-none text-fg">{s.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
