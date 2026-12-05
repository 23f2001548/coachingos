import { getTranslations } from 'next-intl/server';

import { SetPasswordForm } from '@/features/auth/components/set-password-form';
import { requireSession } from '@/lib/auth/session';

export default async function SetPasswordPage({ params }: PageProps<'/t/[tenant]/set-password'>) {
  const { tenant: slug } = await params;
  await requireSession(slug);
  const t = await getTranslations('auth.setPassword');

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-8 px-6 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] font-medium leading-[1.15] text-fg">{t('title')}</h1>
        <p className="text-fg-2">{t('body')}</p>
      </div>
      <SetPasswordForm />
    </main>
  );
}
