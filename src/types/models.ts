/**
 * Normalized data models for VTOP Enhancer.
 *
 * Every record that came from a data source (VTOPCC, sample data or a manual
 * import) carries `meta` so the UI can always tell where a value came from and
 * how fresh it is. Zod schemas validate anything entering the local store.
 */
import { z } from 'zod';

const isoDateTime = z.iso.datetime({ offset: true });
const isoDate = z.iso.date();
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM (24h)');

export const DataSourceSchema = z.enum(['vtopcc', 'mock', 'manual-import']);
export type DataSource = z.infer<typeof DataSourceSchema>;

export const SyncModuleSchema = z.enum([
  'profile',
  'semesters',
  'courses',
  'attendance',
  'attendanceHistory',
  'timetable',
  'calendar',
  'marks',
  'grades',
  'exams',
  'assignments',
]);
export type SyncModule = z.infer<typeof SyncModuleSchema>;

export const RecordMetaSchema = z.object({
  sourcePortal: DataSourceSchema,
  sourceModule: SyncModuleSchema,
  semesterId: z.string().min(1),
  syncedAt: isoDateTime,
  /** When the value was last confirmed against the source. Null = never verified. */
  verifiedAt: isoDateTime.nullable(),
  /** Identifier from the source where available, otherwise a stable derived key. */
  recordId: z.string().min(1),
});
export type RecordMeta = z.infer<typeof RecordMetaSchema>;

export const StudentProfileSchema = z.object({
  name: z.string().min(1),
  registrationNumber: z.string().min(1),
  programme: z.string().nullable(),
  branch: z.string().nullable(),
  school: z.string().nullable(),
  currentSemesterId: z.string().min(1),
  academicYear: z.string().nullable(),
  meta: RecordMetaSchema,
});
export type StudentProfile = z.infer<typeof StudentProfileSchema>;

export const SemesterSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  academicYear: z.string().nullable(),
  startDate: isoDate.nullable(),
  endDate: isoDate.nullable(),
  isCurrent: z.boolean(),
  meta: RecordMetaSchema,
});
export type Semester = z.infer<typeof SemesterSchema>;

export const CourseTypeSchema = z.enum(['theory', 'lab', 'embedded-theory', 'embedded-lab', 'project', 'other']);
export type CourseType = z.infer<typeof CourseTypeSchema>;

export const CourseSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  title: z.string().min(1),
  type: CourseTypeSchema,
  category: z.string().nullable(), // e.g. "Programme Core", "University Elective"
  credits: z.number().nonnegative().nullable(),
  faculty: z.string().nullable(),
  slot: z.string().nullable(),
  venue: z.string().nullable(),
  classNumber: z.string().nullable(),
  semesterId: z.string().min(1),
  meta: RecordMetaSchema,
});
export type Course = z.infer<typeof CourseSchema>;

export const AttendanceSummarySchema = z
  .object({
    courseId: z.string().min(1),
    attended: z.number().int().nonnegative(),
    total: z.number().int().nonnegative(),
    /** Percentage exactly as the portal displays it, if it does. Kept separate from our calculation. */
    portalPercentage: z.number().min(0).max(100).nullable(),
    meta: RecordMetaSchema,
  })
  .refine((s) => s.attended <= s.total, { message: 'attended cannot exceed total' });
export type AttendanceSummary = z.infer<typeof AttendanceSummarySchema>;

export const AttendanceStatusSchema = z.enum(['present', 'absent', 'on-duty', 'leave', 'holiday', 'unverified']);
export type AttendanceStatus = z.infer<typeof AttendanceStatusSchema>;

export const AttendanceRecordSchema = z.object({
  courseId: z.string().min(1),
  date: isoDate,
  slot: z.string().nullable(),
  status: AttendanceStatusSchema,
  /** Raw status text from the source, preserved so we never reinterpret it silently. */
  rawStatus: z.string().nullable(),
  meta: RecordMetaSchema,
});
export type AttendanceRecord = z.infer<typeof AttendanceRecordSchema>;

export const WeekdaySchema = z.enum(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
export type Weekday = z.infer<typeof WeekdaySchema>;

export const TimetableEntrySchema = z.object({
  courseId: z.string().min(1),
  day: WeekdaySchema,
  startTime: hhmm,
  endTime: hhmm,
  slot: z.string().nullable(),
  venue: z.string().nullable(),
  building: z.string().nullable(),
  meta: RecordMetaSchema,
});
export type TimetableEntry = z.infer<typeof TimetableEntrySchema>;

export const CalendarCategorySchema = z.enum([
  'instructional',
  'holiday',
  'cat',
  'fat',
  'exam-other',
  'registration',
  'add-drop',
  'withdrawal',
  'event',
  'deadline',
]);
export type CalendarCategory = z.infer<typeof CalendarCategorySchema>;

export const CalendarEventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: CalendarCategorySchema,
  startDate: isoDate,
  endDate: isoDate,
  description: z.string().nullable(),
  meta: RecordMetaSchema,
});
export type CalendarEvent = z.infer<typeof CalendarEventSchema>;

export const AssessmentSchema = z
  .object({
    id: z.string().min(1),
    courseId: z.string().min(1),
    name: z.string().min(1),
    maxMarks: z.number().positive(),
    obtained: z.number().nonnegative().nullable(), // null = not yet published
    /** Weightage as published by the source. Never assumed. */
    weightage: z.number().nonnegative().nullable(),
    weightedObtained: z.number().nonnegative().nullable(),
    date: isoDate.nullable(),
    meta: RecordMetaSchema,
  })
  .refine((a) => a.obtained === null || a.obtained <= a.maxMarks, { message: 'obtained exceeds max marks' });
export type Assessment = z.infer<typeof AssessmentSchema>;

export const ExamSchema = z.object({
  id: z.string().min(1),
  courseId: z.string().min(1),
  examType: z.string().min(1), // "CAT 1", "FAT", ...
  date: isoDate,
  startTime: hhmm.nullable(),
  endTime: hhmm.nullable(),
  venue: z.string().nullable(),
  seat: z.string().nullable(),
  instructions: z.string().nullable(),
  meta: RecordMetaSchema,
});
export type Exam = z.infer<typeof ExamSchema>;

export const AssignmentStatusSchema = z.enum(['submitted', 'not-submitted', 'unknown']);
export const AssignmentSchema = z.object({
  id: z.string().min(1),
  courseId: z.string().min(1),
  title: z.string().min(1),
  dueDate: isoDateTime,
  submittedAt: isoDateTime.nullable(),
  /** Only "submitted" if the source confirms it. */
  status: AssignmentStatusSchema,
  maxMarks: z.number().positive().nullable(),
  obtained: z.number().nonnegative().nullable(),
  meta: RecordMetaSchema,
});
export type Assignment = z.infer<typeof AssignmentSchema>;

export const GradeSchema = z.object({
  courseId: z.string().min(1),
  courseCode: z.string().min(1),
  courseTitle: z.string().min(1),
  credits: z.number().nonnegative(),
  grade: z.string().min(1),
  semesterId: z.string().min(1),
  meta: RecordMetaSchema,
});
export type Grade = z.infer<typeof GradeSchema>;

export const NotificationKindSchema = z.enum([
  'attendance-below',
  'attendance-near',
  'exam-upcoming',
  'deadline-upcoming',
  'calendar-event',
  'timetable-changed',
  'marks-new',
  'sync-failed',
  'data-stale',
]);
export const NotificationSchema = z.object({
  /** Deterministic key so repeated syncs don't create duplicates. */
  id: z.string().min(1),
  kind: NotificationKindSchema,
  title: z.string().min(1),
  body: z.string(),
  createdAt: isoDateTime,
  read: z.boolean(),
  link: z.string().nullable(),
});
export type AppNotification = z.infer<typeof NotificationSchema>;

export const SyncStatusSchema = z.enum([
  'not-synced',
  'syncing',
  'synced',
  'partial',
  'failed',
  'reauth-required',
  'unavailable',
]);
export type SyncStatus = z.infer<typeof SyncStatusSchema>;

export const SyncLogSchema = z.object({
  id: z.string().min(1),
  source: DataSourceSchema,
  startedAt: isoDateTime,
  finishedAt: isoDateTime.nullable(),
  modules: z.record(z.string(), z.object({ status: SyncStatusSchema, records: z.number().int(), error: z.string().nullable() })),
  recordsUpdated: z.number().int().nonnegative(),
});
export type SyncLog = z.infer<typeof SyncLogSchema>;

export const UserSettingsSchema = z.object({
  attendanceTarget: z.number().min(0.5).max(1),
  /** Sessions held back from the theoretical skip allowance for the conservative figure. */
  safetyBuffer: z.number().int().min(0).max(20),
  theme: z.enum(['light', 'dark', 'system']),
  defaultSemesterId: z.string().nullable(),
  notifications: z.record(NotificationKindSchema, z.boolean()),
  autoSyncOnReconnect: z.boolean(),
  appLockEnabled: z.boolean(),
});
export type UserSettings = z.infer<typeof UserSettingsSchema>;

export const PersonalReminderSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  date: isoDate,
  time: hhmm.nullable(),
  courseId: z.string().nullable(),
  done: z.boolean(),
  createdAt: isoDateTime,
});
export type PersonalReminder = z.infer<typeof PersonalReminderSchema>;

/** Everything a connector can return for one semester. Each module is optional: missing = unavailable. */
export const AcademicDatasetSchema = z.object({
  profile: StudentProfileSchema.nullable(),
  semesters: z.array(SemesterSchema),
  courses: z.array(CourseSchema),
  attendance: z.array(AttendanceSummarySchema),
  attendanceHistory: z.array(AttendanceRecordSchema),
  timetable: z.array(TimetableEntrySchema),
  calendar: z.array(CalendarEventSchema),
  assessments: z.array(AssessmentSchema),
  grades: z.array(GradeSchema),
  exams: z.array(ExamSchema),
  assignments: z.array(AssignmentSchema),
});
export type AcademicDataset = z.infer<typeof AcademicDatasetSchema>;

export const emptyDataset = (): AcademicDataset => ({
  profile: null,
  semesters: [],
  courses: [],
  attendance: [],
  attendanceHistory: [],
  timetable: [],
  calendar: [],
  assessments: [],
  grades: [],
  exams: [],
  assignments: [],
});
