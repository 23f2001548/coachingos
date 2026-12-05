import { z } from 'zod';

/** One weekly class: day 1 = Monday … 7 = Sunday, times as 24-hour `HH:MM`. */
export type ScheduleSlot = { day: 1 | 2 | 3 | 4 | 5 | 6 | 7; start: string; end: string };

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const slotSchema = z
  .object({
    day: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7)]),
    start: time,
    end: time,
  })
  .refine((s) => s.end > s.start, { path: ['end'] });

export const scheduleSchema = z.array(slotSchema).max(14);

/** "Mon, Wed 16:00–17:30 · Sat 11:00–13:00". `dayNames[0]` is Monday. */
export function formatSchedule(slots: ScheduleSlot[], dayNames: readonly string[]): string {
  const sorted = [...slots].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
  const groups = new Map<string, number[]>();
  for (const slot of sorted) {
    const range = `${slot.start}–${slot.end}`;
    groups.set(range, [...(groups.get(range) ?? []), slot.day]);
  }
  return [...groups]
    .map(([range, days]) => `${days.map((d) => dayNames[d - 1]).join(', ')} ${range}`)
    .join(' · ');
}
