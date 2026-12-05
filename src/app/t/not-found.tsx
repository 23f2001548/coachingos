import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { CenteredMessage } from '@/components/centered-message';

/** Shown when a subdomain has no institute (notFound() from the tenant layout). */
export default function TenantNotFound() {
  return (
    <Suspense fallback={<CenteredMessage title="Institute not found" />}>
      <Translated />
    </Suspense>
  );
}

async function Translated() {
  const t = await getTranslations('tenant.notFound');
  return <CenteredMessage title={t('title')} body={t('body')} />;
}
