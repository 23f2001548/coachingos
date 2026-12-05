import { getTranslations } from 'next-intl/server';

import { requireSession } from '@/lib/auth/session';

export default async function DashboardPage({ params }: PageProps<'/t/[tenant]/dashboard'>) {
  const { tenant: slug } = await params;
  const session = await requireSession(slug);
  const t = await getTranslations();

  return (
    <section className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold tracking-tight">{t('dashboard.welcome', { name: session.fullName })}</h1>
      <p className="text-zinc-700 dark:text-zinc-300">{t('dashboard.signedInAs', { role: t(`roles.${session.role}`) })}</p>
    </section>
  );
}
