import type { ScheduleSlot } from './schedule';

export type BatchRow = {
  id: string;
  name: string;
  subjects: string[];
  schedule: ScheduleSlot[];
  capacity: number | null;
  enrolledCount: number;
  teacherNames: string[];
};

export type BatchDetail = BatchRow & {
  teacherIds: string[];
  roster: { studentId: string; rollNumber: string; fullName: string; startedOn: string }[];
};
