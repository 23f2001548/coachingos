import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';

import { CenteredMessage } from '@/components/centered-message';
import { getTenant } from '@/lib/tenant/get-tenant';

/**
 * Every tenant page is per-request (tenant lookup, session), so the whole subtree renders inside
 * <Suspense> as Cache Components requires.
 */
export default function TenantLayout({ children, params }: LayoutProps<'/t/[tenant]'>) {
  return (
    <Suspense fallback={<TenantFallback />}>
      <TenantGate params={params}>{children}</TenantGate>
    </Suspense>
  );
}

async function TenantGate({ params, children }: { params: Promise<{ tenant: string }>; children: ReactNode }) {
  const { tenant: slug } = await params;
  const tenant = await getTenant(slug);
  if (!tenant) notFound();

  if (tenant.status === 'suspended') {
    const t = await getTranslations('tenant.suspended');
    return <CenteredMessage title={t('title', { name: tenant.name })} body={t('body')} />;
  }

  return <NextIntlClientProvider>{children}</NextIntlClientProvider>;
}

function TenantFallback() {
  return <div className="min-h-screen" aria-busy="true" />;
}
