import type { DataSource, SyncModule } from '@/types/models';

export type SessionState = 'connected' | 'not-connected' | 'expired' | 'unknown';

export interface ConnectorAvailability {
  available: boolean;
  /** Plain-language reason when not available, shown to the student. */
  reason: string | null;
}

export type ModuleResult =
  | { kind: 'ok'; records: unknown[] }
  | { kind: 'unavailable'; reason: string }
  | { kind: 'reauth'; reason: string }
  | { kind: 'error'; error: string; retryable: boolean };

export interface FetchContext {
  semesterId: string | null;
  signal?: AbortSignal;
}

/**
 * A source of academic data. Implementations must never request, read or store passwords.
 * Portal-specific details (URLs, HTML parsing) stay inside the implementation.
 */
export interface VtopConnector {
  readonly id: DataSource;
  readonly label: string;
  availability(): Promise<ConnectorAvailability>;
  session(): Promise<SessionState>;
  fetchModule(module: SyncModule, ctx: FetchContext): Promise<ModuleResult>;
}

/** Modules a full sync walks through, in order. Profile first: it tells us the current semester. */
export const SYNC_ORDER: SyncModule[] = [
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
];

export const MODULE_LABEL: Record<SyncModule, string> = {
  profile: 'Profile',
  semesters: 'Semesters',
  courses: 'Courses',
  attendance: 'Attendance summary',
  attendanceHistory: 'Attendance history',
  timetable: 'Timetable',
  calendar: 'Academic calendar',
  marks: 'Marks',
  grades: 'Grades',
  exams: 'Exam schedule',
  assignments: 'Assignments',
};
