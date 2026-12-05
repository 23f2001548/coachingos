import type { ComponentProps, ReactNode } from 'react';

// Shared primitives. Colors and radii come from the tokens in globals.css.
// Tap targets ≥ 44px on touch (min-h-11), 36px on desktop where rows are dense.

export const inputClass =
  'min-h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-[15px] text-fg ' +
  'placeholder:text-fg-3 transition-colors duration-150 ease-out hover:border-fg-3 ' +
  'focus:border-accent focus:outline-none md:min-h-10';

export function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-fg-2">
        {label}
      </label>
      {children}
    </div>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'quiet';

const BUTTON_LOOK: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  secondary: 'border border-line-strong bg-surface text-fg hover:bg-raised',
  quiet: 'text-fg-2 hover:bg-raised hover:text-fg',
};

/** Button look for a <Link> (navigation styled as an action). */
export function buttonClass(variant: ButtonVariant = 'primary', className = '') {
  return (
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-sm font-medium ' +
    `transition-[background-color,color] duration-150 ease-out md:min-h-9 ${BUTTON_LOOK[variant]} ${className}`
  );
}

export function Button({ variant = 'primary', className = '', ...props }: ComponentProps<'button'> & { variant?: ButtonVariant }) {
  return (
    <button
      className={
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-sm font-medium ' +
        'transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98] ' +
        `disabled:pointer-events-none disabled:opacity-60 md:min-h-9 ${BUTTON_LOOK[variant]} ${className}`
      }
      {...props}
    />
  );
}

export function FormMessage({ kind, children }: { kind: 'error' | 'success'; children: ReactNode }) {
  return (
    <p role={kind === 'error' ? 'alert' : 'status'} className={`text-sm ${kind === 'error' ? 'text-negative' : 'text-positive'}`}>
      {children}
    </p>
  );
}

type StampTone = 'positive' | 'muted' | 'accent';

const STAMP_LOOK: Record<StampTone, string> = {
  positive: 'border-positive/45 text-positive',
  muted: 'border-line-strong text-fg-3',
  accent: 'border-accent/50 text-accent',
};

/** Signature detail: statuses read like a rubber stamp in the register (Active, Paid, Present…). */
export function Stamp({ tone, children }: { tone: StampTone; children: ReactNode }) {
  return (
    <span className={`inline-flex h-6 items-center rounded-tag border px-2 font-mono text-xs ${STAMP_LOOK[tone]}`}>
      {children}
    </span>
  );
}

export function PageHeader({ title, meta, children }: { title: string; meta?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] font-medium leading-[1.15] tracking-[-0.01em] text-fg">{title}</h1>
        {meta ? <p className="text-sm text-fg-3">{meta}</p> : null}
      </div>
      {children}
    </header>
  );
}

/** An inline action that opens in place (Transfer, Add guardian…). Native <details>, so it works without JS. */
export function Disclosure({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-control text-sm font-medium text-fg-2 transition-colors duration-150 ease-out hover:text-fg group-open:text-fg md:min-h-9 [&::-webkit-details-marker]:hidden">
        {summary}
      </summary>
      <div className="pb-2 pt-3">{children}</div>
    </details>
  );
}
