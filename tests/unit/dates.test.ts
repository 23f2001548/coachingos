import { todayInIndia } from '@/lib/dates';

describe('todayInIndia', () => {
  it('uses the Asia/Kolkata calendar day, not UTC', () => {
    expect(todayInIndia(new Date('2026-12-31T19:00:00Z'))).toBe('2027-01-01'); // 00:30 IST
  });

  it('returns YYYY-MM-DD', () => {
    expect(todayInIndia(new Date('2026-12-06T10:00:00Z'))).toBe('2026-12-06');
  });
});
