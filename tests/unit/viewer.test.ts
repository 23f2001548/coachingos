import { toViewer } from '@/lib/auth/viewer';

describe('toViewer', () => {
  it('keeps the user, role and institute slug from the session', () => {
    expect(toViewer({ userId: 'u', instituteId: 'i', role: 'teacher', fullName: 'T' }, 'alpha')).toEqual({
      userId: 'u',
      role: 'teacher',
      slug: 'alpha',
    });
  });
});
