/** Pure derivations from the dataset. No React, so they're easy to test. */
import type { AcademicDataset, AppNotification, Course, PersonalReminder, TimetableEntry, UserSettings } from '@/types/models';
import { calculateAttendance, overallAttendance, type AttendanceResult } from '@/services/attendance/calculator';
import type { SyncChanges } from '@/services/sync/changes';
import { addDays, daysBetween, minutesOf, nowMinutes, parseISODate, toISODate, weekdayOf } from '@/utils/date';

export interface CourseAttendanceRow {
  course: Course;
  attended: number;
  total: number;
  portalPercentage: number | null;
  result: AttendanceResult;
}

export function courseAttendance(ds: AcademicDataset, s: Pick<UserSettings, 'attendanceTarget' | 'safetyBuffer'>): CourseAttendanceRow[] {
  return ds.attendance
    .map((a) => {
      const course = ds.courses.find((c) => c.id === a.courseId);
      if (!course) return null;
      return {
        course,
        attended: a.attended,
        total: a.total,
        portalPercentage: a.portalPercentage,
        result: calculateAttendance({ attended: a.attended, total: a.total, target: s.attendanceTarget, safetyBuffer: s.safetyBuffer }),
      };
    })
    .filter((x): x is CourseAttendanceRow => x !== null);
}

export function attendanceOverview(rows: CourseAttendanceRow[]) {
  const overall = overallAttendance(rows);
  return {
    ...overall,
    belowTarget: rows.filter((r) => r.result.standing === 'below-target').length,
    needsAttention: rows.filter((r) => r.result.standing === 'attention' || r.result.standing === 'critical').length,
    totalSkips: rows.reduce((s, r) => s + r.result.maxMisses, 0),
    totalConservativeSkips: rows.reduce((s, r) => s + r.result.conservativeMisses, 0),
  };
}

export type ClassState = 'done' | 'current' | 'next' | 'later';
export interface ScheduledClass {
  entry: TimetableEntry;
  course: Course | undefined;
  state: ClassState;
  minutesUntil: number;
}
export interface FreePeriod {
  start: string;
  end: string;
  minutes: number;
}

export function scheduleFor(ds: AcademicDataset, date: Date, now: Date): { classes: ScheduledClass[]; free: FreePeriod[] } {
  const wd = weekdayOf(date);
  const isToday = toISODate(date) === toISODate(now);
  const nowMin = nowMinutes(now);
  const entries = ds.timetable.filter((t) => t.day === wd).sort((a, b) => minutesOf(a.startTime) - minutesOf(b.startTime));
  let nextAssigned = false;
  const classes = entries.map((entry) => {
    const s = minutesOf(entry.startTime);
    const e = minutesOf(entry.endTime);
    let state: ClassState = 'later';
    if (isToday) {
      if (nowMin >= e) state = 'done';
      else if (nowMin >= s) state = 'current';
      else if (!nextAssigned) {
        state = 'next';
        nextAssigned = true;
      }
    }
    return { entry, course: ds.courses.find((c) => c.id === entry.courseId), state, minutesUntil: s - nowMin };
  });
  const free: FreePeriod[] = [];
  for (let i = 1; i < entries.length; i++) {
    const gap = minutesOf(entries[i]!.startTime) - minutesOf(entries[i - 1]!.endTime);
    if (gap >= 30) free.push({ start: entries[i - 1]!.endTime, end: entries[i]!.startTime, minutes: gap });
  }
  return { classes, free };
}

export type UpcomingKind = 'exam' | 'assignment' | 'calendar' | 'holiday' | 'registration' | 'reminder';
export interface UpcomingItem {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  subtitle: string | null;
  kind: UpcomingKind;
  link: string;
}

export function upcomingItems(ds: AcademicDataset, reminders: PersonalReminder[], now: Date, horizonDays = 30): UpcomingItem[] {
  const today = toISODate(now);
  const limit = toISODate(addDays(now, horizonDays));
  const inRange = (d: string) => d >= today && d <= limit;
  const courseName = (id: string) => ds.courses.find((c) => c.id === id)?.title ?? id;
  const items: UpcomingItem[] = [];
  for (const e of ds.exams) if (inRange(e.date)) items.push({ id: e.id, date: e.date, title: `${e.examType}: ${courseName(e.courseId)}`, subtitle: e.venue, kind: 'exam', link: '/exams' });
  for (const a of ds.assignments) {
    const d = toISODate(new Date(a.dueDate));
    if (a.status !== 'submitted' && inRange(d)) items.push({ id: a.id, date: d, title: a.title, subtitle: courseName(a.courseId), kind: 'assignment', link: '/assignments' });
  }
  for (const c of ds.calendar) {
    // show multi-day events that are ongoing too
    if (c.endDate < today || c.startDate > limit) continue;
    const kind: UpcomingKind = c.category === 'holiday' ? 'holiday' : c.category === 'registration' || c.category === 'add-drop' || c.category === 'withdrawal' ? 'registration' : 'calendar';
    items.push({ id: c.id, date: c.startDate < today ? today : c.startDate, title: c.title, subtitle: c.startDate !== c.endDate ? `Until ${c.endDate}` : null, kind, link: '/calendar' });
  }
  for (const r of reminders) if (!r.done && inRange(r.date)) items.push({ id: r.id, date: r.date, title: r.title, subtitle: 'Personal reminder', kind: 'reminder', link: '/assignments' });
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

export type Urgency = 'completed' | 'overdue' | 'due-soon' | 'upcoming';
export function assignmentUrgency(a: { status: string; dueDate: string }, now: Date): Urgency {
  if (a.status === 'submitted') return 'completed';
  const due = new Date(a.dueDate).getTime();
  if (due < now.getTime()) return 'overdue';
  if (due - now.getTime() <= 3 * 86_400_000) return 'due-soon';
  return 'upcoming';
}

/**
 * Notifications are derived, not appended, so each sync produces the same IDs for the same
 * facts and never duplicates a reminder. Read/dismissed state is stored separately by ID.
 */
export function deriveNotifications(
  ds: AcademicDataset,
  settings: UserSettings,
  ctx: { now: Date; lastSuccessfulSync: string | null; lastResult: string | null; changes?: SyncChanges | null },
): AppNotification[] {
  const out: AppNotification[] = [];
  const at = ctx.lastSuccessfulSync ?? ctx.now.toISOString();
  const targetPct = Math.round(settings.attendanceTarget * 100);
  for (const r of courseAttendance(ds, settings)) {
    if (r.result.standing === 'below-target')
      out.push({ id: `att-below-${r.course.id}-${targetPct}`, kind: 'attendance-below', title: `${r.course.title} is below ${targetPct}%`, body: `Attend the next ${r.result.sessionsToRecover ?? '—'} sessions to recover.`, createdAt: at, read: false, link: '/attendance' });
    else if (r.result.standing === 'critical' || r.result.standing === 'attention')
      out.push({ id: `att-near-${r.course.id}-${targetPct}`, kind: 'attendance-near', title: `${r.course.title} is close to ${targetPct}%`, body: r.result.maxMisses ? `Only ${r.result.maxMisses} more miss(es) allowed.` : 'No further misses allowed.', createdAt: at, read: false, link: '/attendance' });
  }
  for (const e of ds.exams) {
    const n = daysBetween(ctx.now, parseISODate(e.date));
    if (n >= 0 && n <= 7) {
      const c = ds.courses.find((x) => x.id === e.courseId);
      out.push({ id: `exam-${e.id}`, kind: 'exam-upcoming', title: `${e.examType}: ${c?.title ?? e.courseId}`, body: n === 0 ? 'Today' : `In ${n} day(s)${e.venue ? ` · ${e.venue}` : ''}`, createdAt: at, read: false, link: '/exams' });
    }
  }
  for (const a of ds.assignments) {
    const u = assignmentUrgency(a, ctx.now);
    if (u === 'due-soon' || u === 'overdue')
      out.push({ id: `due-${a.id}-${u}`, kind: 'deadline-upcoming', title: u === 'overdue' ? `Overdue: ${a.title}` : `Due soon: ${a.title}`, body: `Due ${new Date(a.dueDate).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`, createdAt: at, read: false, link: '/assignments' });
  }
  for (const c of ds.calendar) {
    const n = daysBetween(ctx.now, parseISODate(c.startDate));
    if (n >= 0 && n <= 3) out.push({ id: `cal-${c.id}`, kind: 'calendar-event', title: c.title, body: n === 0 ? 'Today' : `In ${n} day(s)`, createdAt: at, read: false, link: '/calendar' });
  }
  const ch = ctx.changes;
  if (ch) {
    const cname = (id: string) => ds.courses.find((c) => c.id === id)?.title ?? id;
    if (ch.timetable.length)
      out.push({ id: `tt-${ch.syncId}`, kind: 'timetable-changed', title: 'Your timetable changed', body: ch.timetable.slice(0, 3).map((t) => `${cname(t.courseId)} ${t.kind} (${t.day})`).join('; '), createdAt: ch.at, read: false, link: '/timetable' });
    for (const m of ch.marks)
      out.push({ id: `mark-${m.assessmentId}-${m.obtained}`, kind: 'marks-new', title: m.previous === null ? `New marks: ${m.name}` : `Marks updated: ${m.name}`, body: `${cname(m.courseId)}: ${m.obtained}/${m.maxMarks}${m.previous !== null ? ` (was ${m.previous})` : ''}`, createdAt: ch.at, read: false, link: '/marks' });
    for (const e of ch.exams)
      out.push({ id: `examchg-${e.examId}-${e.detail}`, kind: 'exam-upcoming', title: `${e.examType} updated: ${cname(e.courseId)}`, body: e.detail, createdAt: ch.at, read: false, link: '/exams' });
  }
  if (ctx.lastResult === 'failed' || ctx.lastResult === 'reauth-required')
    out.push({ id: `sync-fail-${ctx.lastResult}`, kind: 'sync-failed', title: ctx.lastResult === 'reauth-required' ? 'VTOP session expired' : 'Last sync failed', body: 'Showing previously synced data.', createdAt: ctx.now.toISOString(), read: false, link: '/settings' });
  if (ctx.lastSuccessfulSync && ctx.now.getTime() - new Date(ctx.lastSuccessfulSync).getTime() > 3 * 86_400_000)
    out.push({ id: `stale-${ctx.lastSuccessfulSync}`, kind: 'data-stale', title: 'Your data is more than 3 days old', body: 'Sync again to refresh attendance and marks.', createdAt: ctx.now.toISOString(), read: false, link: '/' });
  return out.filter((n) => settings.notifications[n.kind] !== false);
}
