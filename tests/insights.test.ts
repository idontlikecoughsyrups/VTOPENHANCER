import { buildSampleDataset } from '@/data/mock/sampleData';
import { courseAttendance, attendanceOverview, deriveNotifications, scheduleFor, upcomingItems, assignmentUrgency } from '@/services/insights';
import { DEFAULT_SETTINGS } from '@/stores/settingsStore';

const NOW = new Date(2026, 11, 3, 10, 0); // Thu 3 Dec 2026, 10:00 local
const ds = buildSampleDataset({ now: NOW });

describe('insights', () => {
  it('computes a row per course with attendance', () => {
    const rows = courseAttendance(ds, DEFAULT_SETTINGS);
    expect(rows.length).toBe(ds.courses.length);
    const o = attendanceOverview(rows);
    expect(o.weightedPercentage).not.toBeNull();
  });

  it('marks current and next class in today\'s timetable', () => {
    const { classes } = scheduleFor(ds, NOW, NOW);
    // Thursday sample: 08:00 done, 09:50 current, 11:40 next
    expect(classes.map((c) => c.state)).toEqual(['done', 'current', 'next']);
  });

  it('lists free periods of 30+ minutes', () => {
    const { free } = scheduleFor(ds, NOW, NOW);
    expect(free.length).toBeGreaterThan(0);
    expect(free.every((f) => f.minutes >= 30)).toBe(true);
  });

  it('upcoming items are sorted and exclude submitted work', () => {
    const items = upcomingItems(ds, [], NOW);
    const dates = items.map((i) => i.date);
    expect([...dates].sort()).toEqual(dates);
    expect(items.some((i) => i.id === 'da-se-1')).toBe(false);
  });

  it('notification IDs are stable across repeated derivations (no duplicates)', () => {
    const ctx = { now: NOW, lastSuccessfulSync: NOW.toISOString(), lastResult: 'synced' };
    const a = deriveNotifications(ds, DEFAULT_SETTINGS, ctx).map((n) => n.id);
    const b = deriveNotifications(ds, DEFAULT_SETTINGS, ctx).map((n) => n.id);
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(a.length);
  });

  it('respects notification preferences', () => {
    const s = { ...DEFAULT_SETTINGS, notifications: { ...DEFAULT_SETTINGS.notifications, 'exam-upcoming': false } };
    const n = deriveNotifications(ds, s, { now: NOW, lastSuccessfulSync: null, lastResult: null });
    expect(n.some((x) => x.kind === 'exam-upcoming')).toBe(false);
  });

  it('never marks unconfirmed assignments as completed', () => {
    expect(assignmentUrgency({ status: 'unknown', dueDate: new Date(2026, 11, 20).toISOString() }, NOW)).toBe('upcoming');
    expect(assignmentUrgency({ status: 'submitted', dueDate: new Date(2026, 10, 1).toISOString() }, NOW)).toBe('completed');
    expect(assignmentUrgency({ status: 'not-submitted', dueDate: new Date(2026, 10, 1).toISOString() }, NOW)).toBe('overdue');
  });
});
