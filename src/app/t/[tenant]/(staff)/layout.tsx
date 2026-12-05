import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

import { DemoBanner } from '@/components/demo-banner';
import { Button } from '@/components/ui';
import { signOut } from '@/features/auth/actions';
import { can } from '@/lib/auth/permissions';
import { STAFF_ROLES } from '@/lib/auth/roles';
import { requireRole } from '@/lib/auth/session';
import { getTenant } from '@/lib/tenant/get-tenant';

export default async function StaffLayout({ children, params }: LayoutProps<'/t/[tenant]'>) {
  const { tenant: slug } = await params;
  const session = await requireRole(slug, STAFF_ROLES);
  const tenant = await getTenant(slug);
  const t = await getTranslations();

  return (
    <div className="flex min-h-screen flex-col">
      <DemoBanner />
      <header className="border-b border-zinc-200 dark:border-zinc-800">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="font-semibold">{tenant?.name}</span>
          <nav className="flex gap-4 text-sm">
            <Link href="/dashboard" className="py-2 underline-offset-4 hover:underline">
              {t('nav.dashboard')}
            </Link>
            {can(session.role, 'staff.manage') ? (
              <Link href="/settings/staff" className="py-2 underline-offset-4 hover:underline">
                {t('nav.staff')}
              </Link>
            ) : null}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-zinc-700 dark:text-zinc-300">{session.fullName}</span>
            <form action={signOut}>
              <Button type="submit" variant="secondary">
                {t('common.signOut')}
              </Button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</div>
    </div>
  );
}
