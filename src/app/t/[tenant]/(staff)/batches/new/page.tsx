import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/ui';
import { BatchForm } from '@/features/batches/components/batch-form';
import { listTeachers } from '@/features/batches/queries';
import { requireRole } from '@/lib/auth/session';

export default async function NewBatchPage({ params }: PageProps<'/t/[tenant]/batches/new'>) {
  const { tenant: slug } = await params;
  await requireRole(slug, ['owner', 'admin']);
  const teachers = await listTeachers(slug);
  const t = await getTranslations('batches');

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <PageHeader title={t('new')} />
      <div className="rounded-card border border-line bg-surface p-5 shadow-sm sm:p-6">
        <BatchForm batch={null} teachers={teachers} />
      </div>
    </div>
  );
}
