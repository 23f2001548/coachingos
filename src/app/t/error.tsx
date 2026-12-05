'use client';

import { CenteredMessage } from '@/components/centered-message';
import { Button } from '@/components/ui';

/** Catches failures in tenant layouts (e.g. the database is unreachable). Kept untranslated on purpose:
 * it must render even when the message provider failed to load. */
export default function TenantError({ reset }: { error: Error; reset: () => void }) {
  return (
    <CenteredMessage title="Something went wrong" body="Please try again in a moment.">
      <Button type="button" onClick={reset} className="mt-2">
        Try again
      </Button>
    </CenteredMessage>
  );
}
