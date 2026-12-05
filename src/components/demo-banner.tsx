import { getTranslations } from 'next-intl/server';

import { isDemoMode } from '@/lib/demo/server';

/** Visible reminder that the data on screen is fake (DEMO_MODE). Renders nothing otherwise. */
export async function DemoBanner() {
  if (!isDemoMode()) return null;
  const t = await getTranslations('demo');
  return (
    <p role="note" className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-950 dark:bg-amber-900 dark:text-amber-50">
      {t('banner')}
    </p>
  );
}
