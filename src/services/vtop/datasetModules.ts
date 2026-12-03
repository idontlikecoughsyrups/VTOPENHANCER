import type { AcademicDataset, SyncModule } from '@/types/models';

/** Which dataset field each sync module fills. */
export const MODULE_FIELD = {
  profile: 'profile',
  semesters: 'semesters',
  courses: 'courses',
  attendance: 'attendance',
  attendanceHistory: 'attendanceHistory',
  timetable: 'timetable',
  calendar: 'calendar',
  marks: 'assessments',
  grades: 'grades',
  exams: 'exams',
  assignments: 'assignments',
} as const satisfies Record<SyncModule, keyof AcademicDataset>;

/** Read a module's records out of a dataset as an array. */
export function moduleRecords(ds: AcademicDataset, m: SyncModule): unknown[] {
  const v = ds[MODULE_FIELD[m]];
  if (v === null || v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}
