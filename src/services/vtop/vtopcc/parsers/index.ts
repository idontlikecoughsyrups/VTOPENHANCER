/**
 * VTOPCC page parsers, one per sync module.
 *
 * Every parser below is a placeholder with verified: false. To implement one:
 *  1. Capture the page from your own logged-in session (Save Page As → HTML only).
 *  2. Anonymize it: `node scripts/anonymize-fixture.mjs in.html tests/fixtures/vtopcc/<module>.html`.
 *  3. Fill in request() with the real route and parse() using the helpers in ../normalize.ts.
 *  4. Add tests/fixtures/vtopcc/<module>.expected.json and run `npm test`.
 *  5. Only then set verified: true.
 */
import type { SyncModule } from '@/types/models';
import type { ModuleParser } from './types';

const placeholder = (module: SyncModule, todo: string): ModuleParser => ({
  module,
  verified: false,
  todo,
  request: () => null,
  parse: () => {
    throw new Error(`Parser for "${module}" is not implemented.`);
  },
});

export const PARSERS: Record<SyncModule, ModuleParser> = {
  profile: placeholder('profile', 'Find the profile page; keep only name, reg. no., programme, branch, school.'),
  semesters: placeholder('semesters', 'Find the semester dropdown and its option value format.'),
  courses: placeholder('courses', 'Course list/time-table registration table: code, title, type code, credits, slot, venue, faculty, class no.'),
  attendance: placeholder('attendance', 'Attendance summary table: attended/total per course and the displayed %; confirm rounding.'),
  attendanceHistory: placeholder('attendanceHistory', 'Per-course detail view: date, slot, status text; confirm OD/leave wording.'),
  timetable: placeholder('timetable', 'Slot grid or list; where slot → time mapping comes from.'),
  calendar: placeholder('calendar', 'Is the academic calendar HTML, an image or a PDF? If PDF, use manual import.'),
  marks: placeholder('marks', 'Marks view: component, max, scored, weightage %, weighted mark per course.'),
  grades: placeholder('grades', 'Grade history: course, credits, grade, semester; portal CGPA if shown.'),
  exams: placeholder('exams', 'Exam schedule: type, date, session/time, venue, seat.'),
  assignments: placeholder('assignments', 'Digital assignment upload page: title, due date, upload status.'),
};

export const verifiedModules = (): SyncModule[] => (Object.values(PARSERS) as ModuleParser[]).filter((p) => p.verified).map((p) => p.module);
