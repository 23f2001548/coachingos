import { formatSchedule, scheduleSchema } from '@/features/batches/schedule';

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

describe('scheduleSchema', () => {
  it('accepts a valid weekly slot', () => {
    expect(scheduleSchema.safeParse([{ day: 1, start: '16:00', end: '17:30' }]).success).toBe(true);
  });

  it('rejects a day outside 1–7', () => {
    expect(scheduleSchema.safeParse([{ day: 8, start: '16:00', end: '17:30' }]).success).toBe(false);
  });

  it('rejects an end before the start', () => {
    expect(scheduleSchema.safeParse([{ day: 1, start: '17:30', end: '16:00' }]).success).toBe(false);
  });

  it('rejects times that are not HH:MM on a 24-hour clock', () => {
    expect(scheduleSchema.safeParse([{ day: 1, start: '24:00', end: '24:30' }]).success).toBe(false);
  });

  it('allows at most 14 slots', () => {
    expect(scheduleSchema.safeParse(Array(15).fill({ day: 1, start: '09:00', end: '10:00' })).success).toBe(false);
  });
});

describe('formatSchedule', () => {
  it('groups days that share a time range, in weekday order', () => {
    expect(
      formatSchedule(
        [
          { day: 3, start: '16:00', end: '17:30' },
          { day: 1, start: '16:00', end: '17:30' },
        ],
        days,
      ),
    ).toBe('Mon, Wed 16:00–17:30');
  });

  it('separates different time ranges', () => {
    expect(
      formatSchedule(
        [
          { day: 1, start: '09:00', end: '10:00' },
          { day: 6, start: '11:00', end: '13:00' },
        ],
        days,
      ),
    ).toBe('Mon 09:00–10:00 · Sat 11:00–13:00');
  });

  it('is empty for no slots', () => {
    expect(formatSchedule([], days)).toBe('');
  });
});
