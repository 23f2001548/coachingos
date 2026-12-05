import { z } from 'zod';

import { scheduleSchema } from './schedule';

const toList = (v: unknown) =>
  typeof v === 'string'
    ? v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : v;

const parseJson = (v: unknown) => {
  if (typeof v !== 'string') return v;
  try {
    return JSON.parse(v);
  } catch {
    return undefined;
  }
};

export const batchInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  subjects: z.preprocess(toList, z.array(z.string().min(1).max(40)).max(8)),
  schedule: z.preprocess(parseJson, scheduleSchema),
  capacity: z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().min(1).max(500).nullable()),
  // Profile ids; save_batch (and the demo store) check each is an active teacher of this institute.
  teacherIds: z.array(z.string().trim().min(1).max(64)).max(20),
});
export type BatchInput = z.infer<typeof batchInputSchema>;
