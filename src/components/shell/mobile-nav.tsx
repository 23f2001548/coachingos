'use client';

import { Menu, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { NavLinks, type NavItem } from './nav-links';

/** Phone layout: the sidebar collapses into one menu button under the top bar. */
export function MobileNav({ items, menuLabel, footer }: { items: NavItem[]; menuLabel: string; footer: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={menuLabel}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex size-11 items-center justify-center rounded-control text-fg-2 transition-colors duration-150 ease-out hover:bg-raised"
      >
        {open ? <X size={18} strokeWidth={1.5} /> : <Menu size={18} strokeWidth={1.5} />}
      </button>
      {open ? (
        <nav id="mobile-nav" className="absolute inset-x-0 top-full z-10 border-b border-line bg-sidebar px-4 pb-4 pt-2 shadow-float">
          <NavLinks items={items} onNavigate={() => setOpen(false)} />
          <div className="mt-4 border-t border-line pt-4">{footer}</div>
        </nav>
      ) : null}
    </>
  );
}
