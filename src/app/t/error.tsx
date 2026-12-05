'use client';

import { CenteredMessage } from '@/components/centered-message';

/** Catches failures in tenant layouts (e.g. the database is unreachable). Kept untranslated on purpose:
 * it must render even when the message provider failed to load. */
export default function TenantError({ reset }: { error: Error; reset: () => void }) {
  return (
    <CenteredMessage title="Something went wrong" body="Please try again in a moment.">
      <button
        type="button"
        onClick={reset}
        className="mt-2 min-h-11 rounded-md bg-zinc-900 px-4 text-white dark:bg-zinc-100 dark:text-zinc-900"
      >
        Try again
      </button>
    </CenteredMessage>
  );
}
