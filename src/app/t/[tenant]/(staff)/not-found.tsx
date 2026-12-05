import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

import { buttonClass } from '@/components/ui';

/** A record that doesn't exist, belongs to another institute, or is hidden from this user — said the same way. */
export default async function RecordNotFound() {
  const t = await getTranslations('records.notFound');
  return (
    <div className="flex max-w-md flex-col items-start gap-3 py-12">
      <h1 className="text-[28px] font-medium leading-[1.15] text-fg">{t('title')}</h1>
      <p className="text-fg-2">{t('body')}</p>
      <Link href="/dashboard" className={buttonClass('secondary', 'mt-2')}>
        {t('back')}
      </Link>
    </div>
  );
}
