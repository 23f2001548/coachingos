import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';

import { LoginForms } from '@/features/auth/components/login-forms';
import { getSessionContext } from '@/lib/auth/session';
import { getTenant } from '@/lib/tenant/get-tenant';

export default async function LoginPage({ params }: PageProps<'/t/[tenant]/login'>) {
  const { tenant: slug } = await params;
  if (await getSessionContext(slug)) redirect('/dashboard');

  const tenant = await getTenant(slug); // existence already checked by the tenant layout
  const t = await getTranslations('auth.login');

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-8 px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">{t('title', { institute: tenant?.name ?? '' })}</h1>
      <LoginForms />
    </main>
  );
}
