/**
 * SAMPLE DATA. Fictional student, faculty, rooms and dates for development and demos.
 * Nothing here comes from VTOPCC, and none of it describes real VIT schedules or policy.
 * Dates are generated relative to "today" so the demo always has upcoming events.
 */
import type {
  AcademicDataset,
  AttendanceRecord,
  AttendanceSummary,
  Assessment,
  Assignment,
  CalendarEvent,
  Course,
  CourseType,
  Exam,
  Grade,
  RecordMeta,
  SyncModule,
  TimetableEntry,
  Weekday,
} from '@/types/models';
import { addDays, toISODate, weekdayOf } from '@/utils/date';

const SEM = 'SAMPLE-FALL-2026-27';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface CourseSeed {
  id: string;
  code: string;
  title: string;
  type: CourseType;
  category: string;
  credits: number;
  faculty: string;
  slot: string;
  venue: string;
  /** Probability of attending a given session, to give a spread of standings. */
  attendRate: number;
  sessions: { day: Weekday; start: string; end: string; slot: string }[];
}

const COURSES: CourseSeed[] = [
  {
    id: 'c-se', code: 'SMPL301L', title: 'Software Engineering', type: 'theory', category: 'Programme Core',
    credits: 3, faculty: 'Dr. Asha Raman', slot: 'A1+TA1', venue: 'AB1-405', attendRate: 0.93,
    sessions: [
      { day: 'MON', start: '08:00', end: '08:50', slot: 'A1' },
      { day: 'WED', start: '09:50', end: '10:40', slot: 'A1' },
      { day: 'FRI', start: '08:55', end: '09:45', slot: 'TA1' },
    ],
  },
  {
    id: 'c-dbms', code: 'SMPL302L', title: 'Database Systems', type: 'embedded-theory', category: 'Programme Core',
    credits: 3, faculty: 'Dr. Vikram Iyer', slot: 'B1+TB1', venue: 'AB2-212', attendRate: 0.8,
    sessions: [
      { day: 'TUE', start: '08:00', end: '08:50', slot: 'B1' },
      { day: 'THU', start: '09:50', end: '10:40', slot: 'B1' },
      { day: 'FRI', start: '11:40', end: '12:30', slot: 'TB1' },
    ],
  },
  {
    id: 'c-dbms-lab', code: 'SMPL302P', title: 'Database Systems Lab', type: 'embedded-lab', category: 'Programme Core',
    credits: 1, faculty: 'Dr. Vikram Iyer', slot: 'L31+L32', venue: 'AB1-608 (Lab)', attendRate: 0.97,
    sessions: [{ day: 'MON', start: '14:00', end: '15:40', slot: 'L31+L32' }],
  },
  {
    id: 'c-os', code: 'SMPL303L', title: 'Operating Systems', type: 'theory', category: 'Programme Core',
    credits: 3, faculty: 'Dr. Meera Krishnan', slot: 'C1+TC1', venue: 'AB1-302', attendRate: 0.7,
    sessions: [
      { day: 'MON', start: '09:50', end: '10:40', slot: 'C1' },
      { day: 'WED', start: '08:00', end: '08:50', slot: 'C1' },
      { day: 'THU', start: '11:40', end: '12:30', slot: 'TC1' },
    ],
  },
  {
    id: 'c-prob', code: 'SMPL202L', title: 'Probability and Statistics', type: 'theory', category: 'Programme Core',
    credits: 3, faculty: 'Dr. Karthik Subramanian', slot: 'D1+TD1', venue: 'AB2-107', attendRate: 0.86,
    sessions: [
      { day: 'TUE', start: '10:45', end: '11:35', slot: 'D1' },
      { day: 'THU', start: '08:00', end: '08:50', slot: 'D1' },
      { day: 'WED', start: '11:40', end: '12:30', slot: 'TD1' },
    ],
  },
  {
    id: 'c-se-lab', code: 'SMPL301P', title: 'Software Engineering Lab', type: 'lab', category: 'Programme Core',
    credits: 1, faculty: 'Dr. Asha Raman', slot: 'L45+L46', venue: 'AB1-610 (Lab)', attendRate: 0.9,
    sessions: [{ day: 'WED', start: '15:50', end: '17:30', slot: 'L45+L46' }],
  },
  {
    id: 'c-econ', code: 'SMPL110L', title: 'Introduction to Economics', type: 'theory', category: 'University Elective',
    credits: 2, faculty: 'Dr. Nisha Paul', slot: 'F1', venue: 'AB3-501', attendRate: 0.78,
    sessions: [
      { day: 'TUE', start: '14:00', end: '14:50', slot: 'F1' },
      { day: 'FRI', start: '14:55', end: '15:45', slot: 'F1' },
    ],
  },
];

export interface SampleOptions {
  now?: Date;
  seed?: number;
}

export function buildSampleDataset({ now = new Date(), seed = 42 }: SampleOptions = {}): AcademicDataset {
  const rand = mulberry32(seed);
  const syncedAt = now.toISOString();
  const meta = (sourceModule: SyncModule, recordId: string): RecordMeta => ({
    sourcePortal: 'mock',
    sourceModule,
    semesterId: SEM,
    syncedAt,
    verifiedAt: syncedAt,
    recordId,
  });

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const semStart = addDays(today, -84);
  const semEnd = addDays(today, 56);
  const d = (offset: number) => toISODate(addDays(today, offset));

  const holidays: { offset: number; title: string }[] = [
    { offset: -60, title: 'Sample holiday' },
    { offset: -33, title: 'Sample festival holiday' },
    { offset: -32, title: 'Sample festival holiday' },
    { offset: 9, title: 'Sample public holiday' },
  ];
  const holidaySet = new Set(holidays.map((h) => d(h.offset)));
  const cat1 = { start: -45, end: -40 };
  const cat2 = { start: 12, end: 17 };

  const calendarSeeds: { title: string; category: CalendarEvent['category']; start: number; end: number }[] = [
    { title: 'Instruction begins', category: 'instructional', start: -84, end: -84 },
    { title: 'Course add/drop window', category: 'add-drop', start: -80, end: -76 },
    { title: 'CAT 1', category: 'cat', start: cat1.start, end: cat1.end },
    { title: 'Course withdrawal deadline', category: 'withdrawal', start: 5, end: 5 },
    { title: 'CAT 2', category: 'cat', start: cat2.start, end: cat2.end },
    { title: 'Technical fest (sample)', category: 'event', start: 24, end: 26 },
    { title: 'Course registration for next semester', category: 'registration', start: 30, end: 33 },
    { title: 'Last instructional day', category: 'instructional', start: 42, end: 42 },
    { title: 'Final assessment tests (FAT)', category: 'fat', start: 45, end: 56 },
    ...holidays.map((h) => ({ title: h.title, category: 'holiday' as const, start: h.offset, end: h.offset })),
  ];
  const calendar: CalendarEvent[] = calendarSeeds.map((e, i) => ({
    id: `cal-${i}`,
    title: e.title,
    category: e.category,
    startDate: d(e.start),
    endDate: d(e.end),
    description: null,
    meta: meta('calendar', `cal-${i}`),
  }));

  const courses: Course[] = COURSES.map((c) => ({
    id: c.id,
    code: c.code,
    title: c.title,
    type: c.type,
    category: c.category,
    credits: c.credits,
    faculty: c.faculty,
    slot: c.slot,
    venue: c.venue,
    classNumber: `SMPL-CL${c.code.slice(-4)}`,
    semesterId: SEM,
    meta: meta('courses', c.id),
  }));

  const timetable: TimetableEntry[] = COURSES.flatMap((c) =>
    c.sessions.map((s, i) => ({
      courseId: c.id,
      day: s.day,
      startTime: s.start,
      endTime: s.end,
      slot: s.slot,
      venue: c.venue,
      building: c.venue.split('-')[0] ?? null,
      meta: meta('timetable', `${c.id}-${i}`),
    })),
  );

  // Attendance history: one record per scheduled session from semester start until today.
  const history: AttendanceRecord[] = [];
  const inCat1 = (date: Date) => {
    const off = Math.round((date.getTime() - today.getTime()) / 86_400_000);
    return off >= cat1.start && off <= cat1.end;
  };
  for (let day = new Date(semStart); day <= today; day = addDays(day, 1)) {
    const iso = toISODate(day);
    const wd = weekdayOf(day);
    if (wd === 'SUN' || inCat1(day)) continue;
    const daysAgo = Math.round((today.getTime() - day.getTime()) / 86_400_000);
    for (const c of COURSES) {
      for (const s of c.sessions.filter((x) => x.day === wd)) {
        if (daysAgo === 0 && s.start > `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`) continue;
        let status: AttendanceRecord['status'];
        let raw: string;
        if (holidaySet.has(iso)) {
          status = 'holiday';
          raw = 'Holiday';
        } else if (daysAgo <= 2) {
          status = 'unverified'; // the sample "portal" hasn't posted the last two days yet
          raw = 'Not yet posted';
        } else {
          const r = rand();
          if (r < c.attendRate) {
            status = 'present';
            raw = 'Present';
          } else if (r < c.attendRate + 0.02) {
            status = 'on-duty';
            raw = 'On Duty';
          } else {
            status = 'absent';
            raw = 'Absent';
          }
        }
        history.push({ courseId: c.id, date: iso, slot: s.slot, status, rawStatus: raw, meta: meta('attendanceHistory', `${c.id}-${iso}-${s.slot}`) });
      }
    }
  }

  // Summary as the sample portal would report it: OD counted as attended (a SAMPLE rule, see docs).
  const attendance: AttendanceSummary[] = COURSES.map((c) => {
    const rows = history.filter((h) => h.courseId === c.id);
    const attended = rows.filter((h) => h.status === 'present' || h.status === 'on-duty').length;
    const total = rows.filter((h) => h.status === 'present' || h.status === 'on-duty' || h.status === 'absent').length;
    return {
      courseId: c.id,
      attended,
      total,
      portalPercentage: total ? Math.ceil((attended / total) * 100) : null,
      meta: meta('attendance', c.id),
    };
  });

  const theory = COURSES.filter((c) => c.type === 'theory' || c.type === 'embedded-theory');
  const exams: Exam[] = theory.flatMap((c, i) => [
    {
      id: `ex-cat2-${c.id}`,
      courseId: c.id,
      examType: 'CAT 2',
      date: d(cat2.start + (i % 5)),
      startTime: i % 2 ? '14:00' : '09:00',
      endTime: i % 2 ? '15:30' : '10:30',
      venue: `AB${(i % 3) + 1}-${300 + i * 7}`,
      seat: `S${12 + i * 3}`,
      instructions: 'Sample instructions: carry your ID card. Calculators per course rules.',
      meta: meta('exams', `ex-cat2-${c.id}`),
    },
    {
      id: `ex-fat-${c.id}`,
      courseId: c.id,
      examType: 'FAT',
      date: d(45 + i * 2),
      startTime: null,
      endTime: null,
      venue: null, // not yet published by the (sample) source
      seat: null,
      instructions: null,
      meta: meta('exams', `ex-fat-${c.id}`),
    },
  ]);

  const assessments: Assessment[] = COURSES.flatMap((c) => {
    const comps =
      c.type === 'lab' || c.type === 'embedded-lab'
        ? [
            { name: 'Lab assessment 1', max: 10, w: 10, off: -60 },
            { name: 'Lab assessment 2', max: 10, w: 10, off: -30 },
            { name: 'Lab assessment 3', max: 10, w: 10, off: -9 },
          ]
        : [
            { name: 'CAT 1', max: 50, w: 15, off: cat1.start },
            { name: 'Digital assignment 1', max: 10, w: 10, off: -50 },
            { name: 'Quiz 1', max: 10, w: 10, off: -20 },
            { name: 'CAT 2', max: 50, w: 15, off: cat2.start, pending: true },
          ];
    return comps.map((p, i) => {
      const pending = 'pending' in p && p.pending;
      const obtained = pending ? null : Math.round(p.max * (0.55 + rand() * 0.42) * 2) / 2;
      return {
        id: `as-${c.id}-${i}`,
        courseId: c.id,
        name: p.name,
        maxMarks: p.max,
        obtained,
        weightage: p.w,
        weightedObtained: obtained === null ? null : Math.round((obtained / p.max) * p.w * 100) / 100,
        date: d(p.off),
        meta: meta('marks', `as-${c.id}-${i}`),
      };
    });
  });

  const dueAt = (offsetDays: number, hh = 23, mm = 59) => {
    const x = addDays(today, offsetDays);
    x.setHours(hh, mm, 0, 0);
    return x.toISOString();
  };
  const assignments: Assignment[] = [
    { id: 'da-se-2', courseId: 'c-se', title: 'Digital assignment 2: Requirements spec', due: 3, status: 'not-submitted' as const },
    { id: 'da-os-2', courseId: 'c-os', title: 'Digital assignment 2: Scheduler simulation', due: 1, status: 'not-submitted' as const },
    { id: 'da-dbms-2', courseId: 'c-dbms', title: 'Digital assignment 2: ER modelling', due: 8, status: 'unknown' as const },
    { id: 'da-prob-1', courseId: 'c-prob', title: 'Digital assignment 1: Case study', due: -2, status: 'not-submitted' as const },
    { id: 'da-se-1', courseId: 'c-se', title: 'Digital assignment 1: Process models', due: -40, status: 'submitted' as const, max: 10, got: 9 },
    { id: 'da-dbms-1', courseId: 'c-dbms', title: 'Digital assignment 1: Relational algebra', due: -35, status: 'submitted' as const, max: 10, got: 8 },
  ].map((a) => ({
    id: a.id,
    courseId: a.courseId,
    title: a.title,
    dueDate: dueAt(a.due),
    submittedAt: a.status === 'submitted' ? dueAt(a.due - 1, 18, 12) : null,
    status: a.status,
    maxMarks: 'max' in a ? (a.max ?? null) : 10,
    obtained: 'got' in a ? (a.got ?? null) : null,
    meta: meta('assignments', a.id),
  }));

  const pastSem = (id: string, rows: [string, string, number, string][]): Grade[] =>
    rows.map(([code, title, credits, grade]) => ({
      courseId: `${id}-${code}`,
      courseCode: code,
      courseTitle: title,
      credits,
      grade,
      semesterId: id,
      meta: { ...meta('grades', `${id}-${code}`), semesterId: id },
    }));
  const grades: Grade[] = [
    ...pastSem('SAMPLE-FALL-2025-26', [
      ['SMPL101L', 'Programming Fundamentals', 3, 'A'],
      ['SMPL101P', 'Programming Fundamentals Lab', 1, 'S'],
      ['SMPL102L', 'Calculus', 4, 'B'],
      ['SMPL103L', 'Engineering Physics', 3, 'B'],
      ['SMPL104L', 'Technical English', 2, 'A'],
    ]),
    ...pastSem('SAMPLE-WIN-2025-26', [
      ['SMPL201L', 'Data Structures', 3, 'S'],
      ['SMPL201P', 'Data Structures Lab', 1, 'S'],
      ['SMPL203L', 'Discrete Mathematics', 4, 'A'],
      ['SMPL204L', 'Digital Logic', 3, 'C'],
      ['SMPL205L', 'Environmental Studies', 2, 'B'],
    ]),
  ];

  return {
    profile: {
      name: 'Demo Student',
      registrationNumber: '24SMP1042',
      programme: 'B.Tech (sample)',
      branch: 'Computer Science and Engineering',
      school: 'School of Computer Science (sample)',
      currentSemesterId: SEM,
      academicYear: '2026-27',
      meta: meta('profile', 'profile'),
    },
    semesters: [
      { id: 'SAMPLE-FALL-2025-26', name: 'Fall Semester 2025-26', academicYear: '2025-26', startDate: null, endDate: null, isCurrent: false, meta: { ...meta('semesters', 's1'), semesterId: 'SAMPLE-FALL-2025-26' } },
      { id: 'SAMPLE-WIN-2025-26', name: 'Winter Semester 2025-26', academicYear: '2025-26', startDate: null, endDate: null, isCurrent: false, meta: { ...meta('semesters', 's2'), semesterId: 'SAMPLE-WIN-2025-26' } },
      { id: SEM, name: 'Fall Semester 2026-27', academicYear: '2026-27', startDate: toISODate(semStart), endDate: toISODate(semEnd), isCurrent: true, meta: meta('semesters', SEM) },
    ],
    courses,
    attendance,
    attendanceHistory: history,
    timetable,
    calendar,
    assessments,
    grades,
    exams,
    assignments,
  };
}
