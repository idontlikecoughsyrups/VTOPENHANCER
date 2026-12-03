import { buildSampleDataset } from '@/data/mock/sampleData';
import { diffDatasets, hasChanges, weeklyTrend } from '@/services/sync/changes';
import { deriveNotifications } from '@/services/insights';
import { DEFAULT_SETTINGS } from '@/stores/settingsStore';
import { useData } from '@/stores/dataStore';
import { MockVtopConnector } from '@/services/vtop/mockConnector';
import { emptyDataset } from '@/types/models';

const NOW = new Date(2026, 11, 3, 10, 0);
const base = buildSampleDataset({ now: NOW });

describe('diffDatasets', () => {
  it('reports nothing for identical data', () => {
    expect(hasChanges(diffDatasets(base, structuredClone(base), 's1', NOW.toISOString()))).toBe(false);
  });

  it('detects attendance deltas', () => {
    const next = structuredClone(base);
    const a = next.attendance[0]!;
    a.total += 3;
    a.attended += 2;
    const c = diffDatasets(base, next, 's1', NOW.toISOString());
    expect(c.attendance).toEqual([expect.objectContaining({ courseId: a.courseId, newlyAttended: 2, newlyMissed: 1 })]);
  });

  it('detects timetable additions, removals and room moves', () => {
    const next = structuredClone(base);
    next.timetable[0]!.venue = 'AB9-999';
    const removed = next.timetable.splice(1, 1)[0]!;
    next.timetable.push({ ...removed, day: 'SAT', startTime: '10:00', endTime: '10:50' });
    const kinds = diffDatasets(base, next, 's1', NOW.toISOString()).timetable.map((t) => t.kind).sort();
    expect(kinds).toEqual(['added', 'moved', 'removed']);
  });

  it('detects newly published and corrected marks', () => {
    const next = structuredClone(base);
    const pending = next.assessments.find((a) => a.obtained === null)!;
    pending.obtained = 40;
    const published = next.assessments.find((a) => a.obtained !== null && a.id !== pending.id)!;
    const old = published.obtained!;
    published.obtained = Math.max(0, old - 1);
    const marks = diffDatasets(base, next, 's1', NOW.toISOString()).marks;
    expect(marks).toEqual(expect.arrayContaining([expect.objectContaining({ assessmentId: pending.id, previous: null }), expect.objectContaining({ assessmentId: published.id, previous: old })]));
  });

  it('detects exam venue publication', () => {
    const next = structuredClone(base);
    const fat = next.exams.find((e) => e.venue === null)!;
    fat.venue = 'AB1-101';
    expect(diffDatasets(base, next, 's1', NOW.toISOString()).exams[0]!.detail).toMatch(/venue published/);
  });

  it('change notifications have stable IDs', () => {
    const next = structuredClone(base);
    next.assessments.find((a) => a.obtained === null)!.obtained = 30;
    const changes = diffDatasets(base, next, 's1', NOW.toISOString());
    const ctx = { now: NOW, lastSuccessfulSync: NOW.toISOString(), lastResult: 'synced', changes };
    const a = deriveNotifications(next, DEFAULT_SETTINGS, ctx).filter((n) => n.kind === 'marks-new').map((n) => n.id);
    const b = deriveNotifications(next, DEFAULT_SETTINGS, ctx).filter((n) => n.kind === 'marks-new').map((n) => n.id);
    expect(a.length).toBe(1);
    expect(a).toEqual(b);
  });
});

describe('weeklyTrend', () => {
  it('ignores holidays and unposted records and is cumulative', () => {
    const t = weeklyTrend([
      { date: '2026-11-02', status: 'present' },
      { date: '2026-11-03', status: 'absent' },
      { date: '2026-11-04', status: 'holiday' },
      { date: '2026-11-10', status: 'present' },
      { date: '2026-11-11', status: 'unverified' },
    ]);
    expect(t).toEqual([
      { weekStart: '2026-11-02', pct: 50, attended: 1, total: 2 },
      { weekStart: '2026-11-09', pct: (2 / 3) * 100, attended: 2, total: 3 },
    ]);
  });
});

describe('store: snapshots and semester switching', () => {
  afterEach(() => useData.getState().resetAll());

  it('keeps a snapshot per successful sync and diffs consecutive syncs', async () => {
    const c = new MockVtopConnector({ now: () => NOW });
    await useData.getState().sync(c);
    await useData.getState().sync(c);
    const s = useData.getState();
    expect(s.attendanceSnapshots).toHaveLength(2);
    expect(s.lastChanges).toBeNull(); // identical data → no change set
  });

  it('switching semester clears semester-scoped data instead of mislabelling it', async () => {
    const c = new MockVtopConnector({ now: () => NOW });
    await useData.getState().sync(c);
    expect(useData.getState().dataset.attendance.length).toBeGreaterThan(0);
    useData.getState().selectSemester('SAMPLE-WIN-2025-26');
    await useData.getState().sync(c);
    const s = useData.getState();
    expect(s.syncedSemesterId).toBe('SAMPLE-WIN-2025-26');
    expect(s.dataset.attendance).toHaveLength(0);
    expect(s.dataset.courses.every((x) => x.semesterId === 'SAMPLE-WIN-2025-26')).toBe(true);
    expect(s.moduleOutcomes.attendance?.status).toBe('unavailable');
    expect(s.dataset.grades.length).toBeGreaterThan(0);
  });

  it('switching back restores the current semester', async () => {
    const c = new MockVtopConnector({ now: () => NOW });
    useData.getState().selectSemester('SAMPLE-WIN-2025-26');
    await useData.getState().sync(c);
    useData.getState().selectSemester('SAMPLE-FALL-2026-27');
    await useData.getState().sync(c);
    expect(useData.getState().dataset.attendance.length).toBeGreaterThan(0);
  });

  it('starting from empty never produces a change set', async () => {
    expect(useData.getState().dataset).toEqual(emptyDataset());
    await useData.getState().sync(new MockVtopConnector({ now: () => NOW }));
    expect(useData.getState().lastChanges).toBeNull();
  });
});
