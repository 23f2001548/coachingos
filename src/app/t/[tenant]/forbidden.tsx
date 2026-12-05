import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { CenteredMessage } from '@/components/centered-message';

export default function TenantForbidden() {
  return (
    <Suspense fallback={<CenteredMessage title="You don't have access to this page" />}>
      <Translated />
    </Suspense>
  );
}

async function Translated() {
  const t = await getTranslations('tenant.forbidden');
  return <CenteredMessage title={t('title')} body={t('body')} />;
}
