import { getTranslations } from 'next-intl/server';

import { isDemoMode } from '@/lib/demo/server';

/** Visible reminder that the data on screen is fake (DEMO_MODE). Renders nothing otherwise. */
export async function DemoBanner() {
  if (!isDemoMode()) return null;
  const t = await getTranslations('demo');
  return (
    <p role="note" className="bg-notice-bg px-4 py-2 text-center text-[13px] text-notice-fg">
      {t('banner')}
    </p>
  );
}
