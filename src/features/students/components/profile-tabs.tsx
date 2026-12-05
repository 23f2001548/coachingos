import Link from 'next/link';

export const PROFILE_TABS = ['overview', 'attendance', 'fees', 'exams', 'documents'] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];

export function toProfileTab(value: unknown): ProfileTab {
  return PROFILE_TABS.find((tab) => tab === value) ?? 'overview';
}

/** Tabs are links (?tab=…), so each tab has its own URL and works without JS. */
export function ProfileTabs({ studentId, active, labels }: { studentId: string; active: ProfileTab; labels: Record<ProfileTab, string> }) {
  return (
    <nav className="overflow-x-auto [scrollbar-width:none]">
      <ul className="inline-flex gap-1 rounded-control bg-raised p-1">
        {PROFILE_TABS.map((tab) => (
          <li key={tab}>
            <Link
              href={tab === 'overview' ? `/students/${studentId}` : `/students/${studentId}?tab=${tab}`}
              aria-current={tab === active ? 'page' : undefined}
              className={
                'inline-flex min-h-10 items-center whitespace-nowrap rounded-tag px-3 text-sm font-medium transition-colors duration-150 ease-out md:min-h-8 ' +
                (tab === active ? 'bg-surface text-fg shadow-sm' : 'text-fg-2 hover:text-fg')
              }
            >
              {labels[tab]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
