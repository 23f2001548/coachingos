import { formatPhone } from '@/lib/phone';

describe('formatPhone', () => {
  it('groups an Indian mobile number for reading', () => {
    expect(formatPhone('+919812300001')).toBe('+91 98123 00001');
  });

  it('leaves other numbers as they are', () => {
    expect(formatPhone('+14155550100')).toBe('+14155550100');
  });
});
