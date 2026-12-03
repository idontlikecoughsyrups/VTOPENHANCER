/**
 * Change detection between two synced datasets from the same source.
 * Used for "since your last sync" views and for change notifications.
 * Pure functions: no store access.
 */
import type { AcademicDataset } from '@/types/models';

export interface AttendanceChange {
  courseId: string;
  before: { attended: number; total: number };
  after: { attended: number; total: number };
  /** Sessions newly counted as attended / missed since the previous sync. */
  newlyAttended: number;
  newlyMissed: number;
}

export interface TimetableChange {
  kind: 'added' | 'removed' | 'moved';
  courseId: string;
  day: string;
  detail: string;
}

export interface MarkChange {
  assessmentId: string;
  courseId: string;
  name: string;
  obtained: number;
  maxMarks: number;
  /** null = newly published, otherwise the previous value (a correction). */
  previous: number | null;
}

export interface ExamChange {
  examId: string;
  courseId: string;
  examType: string;
  detail: string;
}

export interface SyncChanges {
  syncId: string;
  at: string;
  attendance: AttendanceChange[];
  timetable: TimetableChange[];
  marks: MarkChange[];
  exams: ExamChange[];
}

export function hasChanges(c: SyncChanges | null): boolean {
  return !!c && c.attendance.length + c.timetable.length + c.marks.length + c.exams.length > 0;
}

export function diffDatasets(prev: AcademicDataset, next: AcademicDataset, syncId: string, at: string): SyncChanges {
  const attendance: AttendanceChange[] = [];
  for (const a of next.attendance) {
    const p = prev.attendance.find((x) => x.courseId === a.courseId);
    if (!p || (p.attended === a.attended && p.total === a.total)) continue;
    const dTotal = a.total - p.total;
    const dAtt = a.attended - p.attended;
    attendance.push({
      courseId: a.courseId,
      before: { attended: p.attended, total: p.total },
      after: { attended: a.attended, total: a.total },
      newlyAttended: Math.max(0, dAtt),
      newlyMissed: Math.max(0, dTotal - dAtt),
    });
  }

  const ttKey = (t: { courseId: string; day: string; startTime: string }) => `${t.courseId}|${t.day}|${t.startTime}`;
  const prevTt = new Map(prev.timetable.map((t) => [ttKey(t), t]));
  const nextTt = new Map(next.timetable.map((t) => [ttKey(t), t]));
  const timetable: TimetableChange[] = [];
  for (const [k, t] of nextTt) {
    const p = prevTt.get(k);
    if (!p) timetable.push({ kind: 'added', courseId: t.courseId, day: t.day, detail: `${t.startTime}–${t.endTime}${t.venue ? ` · ${t.venue}` : ''}` });
    else if (p.venue !== t.venue || p.endTime !== t.endTime) timetable.push({ kind: 'moved', courseId: t.courseId, day: t.day, detail: `${p.venue ?? '?'} → ${t.venue ?? '?'} (${t.startTime})` });
  }
  for (const [k, t] of prevTt) if (!nextTt.has(k)) timetable.push({ kind: 'removed', courseId: t.courseId, day: t.day, detail: `${t.startTime}–${t.endTime}` });

  const marks: MarkChange[] = [];
  for (const a of next.assessments) {
    if (a.obtained === null) continue;
    const p = prev.assessments.find((x) => x.id === a.id);
    if (p && p.obtained === a.obtained) continue;
    marks.push({ assessmentId: a.id, courseId: a.courseId, name: a.name, obtained: a.obtained, maxMarks: a.maxMarks, previous: p?.obtained ?? null });
  }

  const exams: ExamChange[] = [];
  for (const e of next.exams) {
    const p = prev.exams.find((x) => x.id === e.id);
    if (!p) exams.push({ examId: e.id, courseId: e.courseId, examType: e.examType, detail: `Scheduled for ${e.date}` });
    else {
      const parts: string[] = [];
      if (p.date !== e.date) parts.push(`date ${p.date} → ${e.date}`);
      if (p.venue !== e.venue) parts.push(p.venue === null ? `venue published: ${e.venue}` : `venue ${p.venue} → ${e.venue ?? 'removed'}`);
      if (p.seat !== e.seat && e.seat) parts.push(`seat ${e.seat}`);
      if (p.startTime !== e.startTime) parts.push(`time ${p.startTime ?? '?'} → ${e.startTime ?? '?'}`);
      if (parts.length) exams.push({ examId: e.id, courseId: e.courseId, examType: e.examType, detail: parts.join(', ') });
    }
  }

  return { syncId, at, attendance, timetable, marks, exams };
}

/** Lightweight per-sync attendance snapshot kept for history. */
export interface AttendanceSnapshot {
  at: string;
  rows: { courseId: string; attended: number; total: number }[];
}

export function snapshotOf(ds: AcademicDataset, at: string): AttendanceSnapshot {
  return { at, rows: ds.attendance.map((a) => ({ courseId: a.courseId, attended: a.attended, total: a.total })) };
}

/**
 * Cumulative attendance % at the end of each week, from day-wise records.
 * Counts present + on-duty as attended and absent as missed; holiday and
 * not-yet-posted records are ignored. This mirrors the SAMPLE source's rule and is
 * labelled as derived; the official figure is the summary count.
 */
export function weeklyTrend(records: { date: string; status: string }[]): { weekStart: string; pct: number; attended: number; total: number }[] {
  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
  const out: { weekStart: string; pct: number; attended: number; total: number }[] = [];
  let att = 0;
  let tot = 0;
  let currentWeek: string | null = null;
  const weekOf = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y!, m! - 1, d!);
    dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };
  for (const r of sorted) {
    const w = weekOf(r.date);
    if (currentWeek && w !== currentWeek && tot > 0) out.push({ weekStart: currentWeek, pct: (att / tot) * 100, attended: att, total: tot });
    currentWeek = w;
    if (r.status === 'present' || r.status === 'on-duty') {
      att++;
      tot++;
    } else if (r.status === 'absent') tot++;
  }
  if (currentWeek && tot > 0 && out[out.length - 1]?.weekStart !== currentWeek) out.push({ weekStart: currentWeek, pct: (att / tot) * 100, attended: att, total: tot });
  return out;
}
