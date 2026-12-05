import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';

import { DemoBanner } from '@/components/demo-banner';
import { FormMessage } from '@/components/ui';
import { LoginForms } from '@/features/auth/components/login-forms';
import { getSessionContext } from '@/lib/auth/session';
import { isDemoMode } from '@/lib/demo/server';
import { getTenant } from '@/lib/tenant/get-tenant';

/** Errors handed over by /auth/confirm as ?error=… */
const LINK_ERRORS: Record<string, string> = {
  link: 'errors.linkInvalid',
  wrongInstitute: 'errors.wrongInstitute',
};

export default async function LoginPage({ params, searchParams }: PageProps<'/t/[tenant]/login'>) {
  const { tenant: slug } = await params;
  if (await getSessionContext(slug)) redirect('/dashboard');

  const { error } = await searchParams;
  const tenant = await getTenant(slug); // existence already checked by the tenant layout
  const t = await getTranslations('auth');
  const linkError = typeof error === 'string' ? LINK_ERRORS[error] : undefined;

  return (
    <>
      <DemoBanner />
      <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-8 px-6 py-12">
        <h1 className="text-2xl font-semibold tracking-tight">{t('login.title', { institute: tenant?.name ?? '' })}</h1>
        {linkError ? <FormMessage kind="error">{t(linkError)}</FormMessage> : null}
        <LoginForms />
        {isDemoMode() ? <p className="text-sm text-zinc-700 dark:text-zinc-300">{t('demoHint')}</p> : null}
      </main>
    </>
  );
}
