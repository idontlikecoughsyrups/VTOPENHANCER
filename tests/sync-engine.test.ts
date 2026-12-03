import { runSync, validateRecords } from '@/services/sync/syncEngine';
import { MockVtopConnector } from '@/services/vtop/mockConnector';
import { ManualImportConnector, parseExportFile } from '@/services/vtop/manualImportConnector';
import { VtopccConnector } from '@/services/vtop/vtopccConnector';
import { buildSampleDataset } from '@/data/mock/sampleData';
import { emptyDataset, AcademicDatasetSchema } from '@/types/models';

const NOW = new Date('2026-12-03T10:00:00+05:30');
const fixedNow = () => NOW;

describe('sample data', () => {
  it('is fully valid against the schemas', () => {
    const ds = buildSampleDataset({ now: NOW });
    expect(AcademicDatasetSchema.safeParse(ds).success).toBe(true);
    expect(ds.attendance.length).toBe(ds.courses.length);
    expect(ds.attendance.every((a) => a.meta.sourcePortal === 'mock')).toBe(true);
  });
  it('is deterministic for a given seed and date', () => {
    expect(buildSampleDataset({ now: NOW })).toEqual(buildSampleDataset({ now: NOW }));
  });
});

describe('sync engine', () => {
  it('syncs every module from the mock connector', async () => {
    const r = await runSync(new MockVtopConnector({ now: fixedNow }), emptyDataset(), { now: fixedNow, backoffMs: 0 });
    expect(r.overall).toBe('synced');
    expect(r.dataset.profile?.name).toBe('Demo Student');
    expect(r.dataset.courses.length).toBeGreaterThan(0);
    expect(r.log.recordsUpdated).toBeGreaterThan(0);
  });

  it('re-syncing identical data reports zero changes', async () => {
    const c = new MockVtopConnector({ now: fixedNow });
    const first = await runSync(c, emptyDataset(), { now: fixedNow });
    const second = await runSync(c, first.dataset, { now: () => new Date(NOW.getTime() + 60000) });
    expect(second.log.recordsUpdated).toBe(0);
  });

  it('partial failure keeps previously synced data for the failed module', async () => {
    const good = await runSync(new MockVtopConnector({ now: fixedNow }), emptyDataset(), { now: fixedNow });
    const flaky = new MockVtopConnector({
      now: fixedNow,
      failModules: { attendance: { kind: 'error', error: 'Portal timeout', retryable: false } },
    });
    const r = await runSync(flaky, good.dataset, { now: fixedNow });
    expect(r.overall).toBe('partial');
    expect(r.modules.attendance.status).toBe('failed');
    expect(r.dataset.attendance).toEqual(good.dataset.attendance);
    expect(r.modules.timetable.status).toBe('synced');
  });

  it('session expiry stops the run and preserves all data', async () => {
    const good = await runSync(new MockVtopConnector({ now: fixedNow }), emptyDataset(), { now: fixedNow });
    const expired = new MockVtopConnector({ now: fixedNow, failModules: { courses: { kind: 'reauth', reason: 'expired' } } });
    const r = await runSync(expired, good.dataset, { now: fixedNow });
    expect(r.overall).toBe('reauth-required');
    expect(r.modules.attendance.status).toBe('reauth-required');
    expect(r.dataset.attendance).toEqual(good.dataset.attendance);
    expect(r.dataset.courses).toEqual(good.dataset.courses);
  });

  it('retries retryable errors with backoff', async () => {
    let calls = 0;
    const c = new MockVtopConnector({ now: fixedNow });
    const orig = c.fetchModule.bind(c);
    c.fetchModule = async (m) => {
      if (m === 'timetable' && calls++ === 0) return { kind: 'error', error: 'blip', retryable: true };
      return orig(m);
    };
    const r = await runSync(c, emptyDataset(), { now: fixedNow, retries: 1, backoffMs: 0 });
    expect(r.modules.timetable.status).toBe('synced');
  });

  it('drops invalid records and de-duplicates by recordId', () => {
    const ds = buildSampleDataset({ now: NOW });
    const a = ds.attendance[0]!;
    const { valid, invalid } = validateRecords('attendance', [a, { ...a }, { ...a, attended: 999 }, { junk: true }]);
    expect(valid.length).toBe(1);
    expect(invalid).toBe(2);
  });

  it('all-invalid response keeps previous data', async () => {
    const good = await runSync(new MockVtopConnector({ now: fixedNow }), emptyDataset(), { now: fixedNow });
    const bad = new MockVtopConnector({ now: fixedNow, failModules: { exams: { kind: 'ok', records: [{ nope: 1 }] } } });
    const r = await runSync(bad, good.dataset, { now: fixedNow });
    expect(r.modules.exams.status).toBe('failed');
    expect(r.dataset.exams).toEqual(good.dataset.exams);
  });

  it('VTOPCC connector reports unavailable without the extension and never fabricates data', async () => {
    const c = new VtopccConnector();
    expect((await c.availability()).available).toBe(false);
    const r = await runSync(c, emptyDataset(), { now: fixedNow });
    expect(r.overall).toBe('unavailable');
    expect(r.dataset).toEqual(emptyDataset());
  });
});

describe('manual import', () => {
  it('rejects non-export files', () => {
    expect(parseExportFile('nope').ok).toBe(false);
    expect(parseExportFile('{"app":"other"}').ok).toBe(false);
  });
  it('imports modules present in the file and marks the rest unavailable', async () => {
    const ds = buildSampleDataset({ now: NOW });
    const file = JSON.stringify({ app: 'vtop-enhancer', formatVersion: 1, exportedAt: NOW.toISOString(), dataset: { courses: ds.courses } });
    const parsed = parseExportFile(file);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const r = await runSync(new ManualImportConnector(parsed.dataset), emptyDataset(), { now: fixedNow });
    expect(r.modules.courses.status).toBe('synced');
    expect(r.modules.attendance.status).toBe('unavailable');
    expect(r.overall).toBe('partial');
  });
});
