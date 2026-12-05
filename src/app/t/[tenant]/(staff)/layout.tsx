import { LogOut } from 'lucide-react';
import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';

import { DemoBanner } from '@/components/demo-banner';
import { MobileNav } from '@/components/shell/mobile-nav';
import { NavLinks, type NavItem } from '@/components/shell/nav-links';
import { Button } from '@/components/ui';
import { signOut } from '@/features/auth/actions';
import { can } from '@/lib/auth/permissions';
import { STAFF_ROLES } from '@/lib/auth/roles';
import { requireRole, type SessionContext } from '@/lib/auth/session';
import { getTenant } from '@/lib/tenant/get-tenant';
import StaffLoading from './loading';

// The shell depends on the URL (tenant) and the session, so it streams in behind a Suspense
// boundary; arriving from login or another tenant page shows an empty frame at once instead of blocking.
export default function StaffLayout({ children, params }: LayoutProps<'/t/[tenant]'>) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <StaffShell params={params}>{children}</StaffShell>
    </Suspense>
  );
}

function ShellFallback() {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="hidden w-[248px] shrink-0 border-r border-line bg-sidebar md:block" />
      <header className="h-14 border-b border-line bg-sidebar md:hidden" />
      <main className="w-full max-w-[1440px] flex-1 px-4 py-6 md:px-8 md:py-8">
        <StaffLoading />
      </main>
    </div>
  );
}

async function StaffShell({ children, params }: LayoutProps<'/t/[tenant]'>) {
  const { tenant: slug } = await params;
  const session = await requireRole(slug, STAFF_ROLES);
  const tenant = await getTenant(slug);
  const t = await getTranslations();

  const items: NavItem[] = [{ href: '/dashboard', label: t('nav.dashboard'), icon: 'dashboard' }];
  if (can(session.role, 'students.view')) {
    items.push({ href: '/students', label: t('nav.students'), icon: 'students' });
    items.push({ href: '/batches', label: t('nav.batches'), icon: 'batches' });
  }
  if (can(session.role, 'staff.manage')) items.push({ href: '/settings/staff', label: t('nav.staff'), icon: 'staff' });

  const account = <AccountBlock session={session} roleLabel={t(`roles.${session.role}`)} signOutLabel={t('common.signOut')} />;

  return (
    <div className="flex min-h-screen flex-col">
      <DemoBanner />
      <div className="flex flex-1 flex-col md:flex-row">
        {/* Desktop sidebar */}
        <aside className="hidden w-[248px] shrink-0 flex-col border-r border-line bg-sidebar md:flex">
          <div className="flex h-16 items-center px-5">
            <span className="truncate text-base font-medium text-fg">{tenant?.name}</span>
          </div>
          <nav className="flex-1 px-3">
            <NavLinks items={items} />
          </nav>
          <div className="border-t border-line p-3">{account}</div>
        </aside>

        {/* Phone top bar */}
        <header className="relative flex h-14 items-center justify-between border-b border-line bg-sidebar pl-4 pr-2 md:hidden">
          <span className="truncate text-base font-medium text-fg">{tenant?.name}</span>
          <MobileNav items={items} menuLabel={t('nav.menu')} footer={account} />
        </header>

        <main className="w-full max-w-[1440px] flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}

function AccountBlock({ session, roleLabel, signOutLabel }: { session: SessionContext; roleLabel: string; signOutLabel: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0 px-2">
        <p className="truncate text-sm font-medium text-fg">{session.fullName}</p>
        <p className="truncate text-xs text-fg-3">{roleLabel}</p>
      </div>
      <form action={signOut}>
        <Button type="submit" variant="quiet" aria-label={signOutLabel} title={signOutLabel} className="px-3">
          <LogOut aria-hidden size={16} strokeWidth={1.5} />
        </Button>
      </form>
    </div>
  );
}
