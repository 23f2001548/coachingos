'use client';

import { CalendarRange, GraduationCap, LayoutDashboard, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export type NavItem = { href: string; label: string; icon: 'dashboard' | 'students' | 'batches' | 'staff' };

// Icons are mapped here because components can't be passed from server to client components.
const ICONS = { dashboard: LayoutDashboard, students: GraduationCap, batches: CalendarRange, staff: Users } as const;

export function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={
                'flex h-11 items-center gap-2.5 rounded-control px-3 text-[15px] transition-colors duration-150 ease-out md:h-9 md:text-sm ' +
                (active ? 'bg-surface font-medium text-fg shadow-sm' : 'text-fg-2 hover:bg-raised hover:text-fg')
              }
            >
              <Icon aria-hidden size={16} strokeWidth={1.5} className={active ? 'text-accent' : 'text-fg-3'} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
