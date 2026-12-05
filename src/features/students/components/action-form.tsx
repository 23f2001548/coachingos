'use client';

import { useTranslations } from 'next-intl';
import { useActionState, type ReactNode } from 'react';

import { Button, FormMessage } from '@/components/ui';
import type { ActionResult } from '@/lib/action-result';

type Action = (prev: ActionResult, fd: FormData) => Promise<ActionResult>;

/** A small form for one profile action: fields, a submit button and the action's error beside it. */
export function ActionForm({
  action,
  submit,
  variant = 'secondary',
  hidden,
  children,
}: {
  action: Action;
  submit: string;
  variant?: 'primary' | 'secondary' | 'quiet';
  hidden: Record<string, string>;
  children?: ReactNode;
}) {
  const t = useTranslations();
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} className="flex flex-col gap-4">
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children ? <div className="grid gap-4 sm:grid-cols-2">{children}</div> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={variant} disabled={pending}>
          {submit}
        </Button>
        {state && !state.ok ? <FormMessage kind="error">{t(state.error)}</FormMessage> : null}
      </div>
    </form>
  );
}
