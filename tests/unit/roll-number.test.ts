import { formatRollNumber, rollCounterKind } from '@/lib/roll-number';

describe('formatRollNumber', () => {
  it('pads the yearly sequence to four digits', () => {
    expect(formatRollNumber(2026, 1)).toBe('2026-0001');
    expect(formatRollNumber(2026, 9999)).toBe('2026-9999');
  });

  it('never truncates a sequence past 9999', () => {
    expect(formatRollNumber(2026, 10000)).toBe('2026-10000');
  });
});

describe('rollCounterKind', () => {
  it('keys the counter by the admission year', () => {
    expect(rollCounterKind('2027-01-01')).toBe('roll:2027');
  });
});
