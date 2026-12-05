import { Stamp } from '@/components/ui';

/** "18 / 30" in mono, or "18" for an unlimited batch; a Full stamp at capacity. */
export function Seats({ enrolled, capacity, fullLabel }: { enrolled: number; capacity: number | null; fullLabel: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-mono text-sm text-fg-2">{capacity === null ? enrolled : `${enrolled} / ${capacity}`}</span>
      {capacity !== null && enrolled >= capacity ? <Stamp tone="accent">{fullLabel}</Stamp> : null}
    </span>
  );
}
