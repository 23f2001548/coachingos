import { getTranslations } from 'next-intl/server';
import { io } from 'next/cache';

import { PageHeader } from '@/components/ui';
import { listBatches } from '@/features/batches/queries';
import { StudentForm } from '@/features/students/components/student-form';
import { requireRole } from '@/lib/auth/session';
import { todayInIndia } from '@/lib/dates';

export default async function NewStudentPage({ params }: PageProps<'/t/[tenant]/students/new'>) {
  const { tenant: slug } = await params;
  await requireRole(slug, ['owner', 'admin']);
  const batches = await listBatches(slug);
  const t = await getTranslations('students');
  await io(); // today's date is per request
  const today = todayInIndia();

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <PageHeader title={t('add')} />
      <div className="rounded-card border border-line bg-surface p-5 shadow-sm sm:p-6">
        <StudentForm
          mode="create"
          today={today}
          batches={batches.map((b) => ({ id: b.id, name: b.name, full: b.capacity !== null && b.enrolledCount >= b.capacity }))}
        />
      </div>
    </div>
  );
}
