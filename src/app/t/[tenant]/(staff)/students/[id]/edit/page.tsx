import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { PageHeader } from '@/components/ui';
import { StudentForm } from '@/features/students/components/student-form';
import { getStudent } from '@/features/students/queries';
import { requireRole } from '@/lib/auth/session';

export default async function EditStudentPage({ params }: PageProps<'/t/[tenant]/students/[id]/edit'>) {
  const { tenant: slug, id } = await params;
  await requireRole(slug, ['owner', 'admin']);
  const student = await getStudent(slug, id);
  if (!student) notFound();
  const t = await getTranslations('students.form');

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <PageHeader title={t('editTitle')} meta={<span className="font-mono">{student.rollNumber}</span>} />
      <div className="rounded-card border border-line bg-surface p-5 shadow-sm sm:p-6">
        <StudentForm mode="edit" student={student} />
      </div>
    </div>
  );
}
