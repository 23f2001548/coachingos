import { batchInputSchema } from '@/features/batches/schemas';

describe('batchInputSchema', () => {
  it('splits subjects, and treats an empty capacity as unlimited', () => {
    expect(batchInputSchema.parse({ name: 'JEE Physics 2027', subjects: 'Physics, ', schedule: [], capacity: '', teacherIds: [] })).toEqual({
      name: 'JEE Physics 2027',
      subjects: ['Physics'],
      schedule: [],
      capacity: null,
      teacherIds: [],
    });
  });

  it('rejects a capacity of zero', () => {
    expect(batchInputSchema.safeParse({ name: 'Chemistry', subjects: '', schedule: [], capacity: '0', teacherIds: [] }).success).toBe(false);
  });

  it('rejects a capacity above 500', () => {
    expect(batchInputSchema.safeParse({ name: 'Chemistry', subjects: '', schedule: [], capacity: '501', teacherIds: [] }).success).toBe(false);
  });

  it('accepts any profile id for teachers (the RPC checks they are teachers of this institute)', () => {
    expect(batchInputSchema.safeParse({ name: 'Chemistry', subjects: '', schedule: '[]', capacity: '', teacherIds: ['demo-alpha-teacher'] }).success).toBe(true);
  });
});
