import { attendanceStatusFromText, courseTypeFromCode, parsePortalDate, parseTime, pick, redact, tableToRows, parseIntStrict } from '@/services/vtop/vtopcc/normalize';
import { classifyResponse, VTOPCC_SESSION_RULES } from '@/services/vtop/vtopcc/sessionRules';
import { RequestQueue, SessionExpiredError, TransientError, RateLimitError } from '@/services/vtop/vtopcc/requestQueue';
import { fetchModule } from '@/services/vtop/vtopcc/portalClient';
import { PARSERS, verifiedModules } from '@/services/vtop/vtopcc/parsers';
import type { ModuleParser } from '@/services/vtop/vtopcc/parsers/types';
import { VERIFIED_MODULES } from '@/services/vtop/vtopccConnector';
import { AttendanceSummarySchema } from '@/types/models';

const html = (s: string) => new DOMParser().parseFromString(s, 'text/html');

describe('normalize helpers', () => {
  it('reads tables by header', () => {
    const doc = html('<table><tr><th>Course Code</th><th>Attended Classes</th></tr><tr><td> X101 </td><td>36</td></tr></table>');
    const rows = tableToRows(doc.querySelector('table')!);
    expect(rows).toEqual([{ 'course code': 'X101', 'attended classes': '36' }]);
    expect(pick(rows[0]!, 'Course-Code')).toBe('X101');
  });
  it('parses portal dates day-first and rejects impossible dates', () => {
    expect(parsePortalDate('03-Dec-2026')).toBe('2026-12-03');
    expect(parsePortalDate('03/12/2026')).toBe('2026-12-03');
    expect(parsePortalDate('2026-12-03')).toBe('2026-12-03');
    expect(parsePortalDate('31-02-2026')).toBeNull();
    expect(parsePortalDate('soon')).toBeNull();
  });
  it('parses times', () => {
    expect(parseTime('8:00 AM')).toBe('08:00');
    expect(parseTime('12:30 PM')).toBe('12:30');
    expect(parseTime('2:50 pm')).toBe('14:50');
    expect(parseTime('25:00')).toBeNull();
  });
  it('maps unknown codes and statuses conservatively', () => {
    expect(courseTypeFromCode('ETH')).toBe('embedded-theory');
    expect(courseTypeFromCode('XYZ')).toBe('other');
    expect(attendanceStatusFromText('Present')).toBe('present');
    expect(attendanceStatusFromText('Pending approval')).toBe('unverified');
    expect(parseIntStrict('3.5')).toBeNull();
  });
  it('redacts registration numbers', () => {
    expect(redact('Hello 24BCE1234')).toBe('Hello [REG]');
  });
});

describe('session rules', () => {
  it('answer unknown while unverified instead of guessing', () => {
    expect(VTOPCC_SESSION_RULES.verified).toBe(false);
    expect(classifyResponse('https://vtopcc.vit.ac.in/anything', 'any text')).toBe('unknown');
  });
  it('classify by URL and markers when configured', () => {
    const rules = { verified: true, loginUrlPatterns: [/\/login/], loggedOutMarkers: ['Session expired'], loggedInMarkers: ['Logout'] };
    expect(classifyResponse('https://x/login', '', rules)).toBe('logged-out');
    expect(classifyResponse('https://x/home', 'Session expired', rules)).toBe('logged-out');
    expect(classifyResponse('https://x/home', 'Logout', rules)).toBe('authenticated');
  });
});

describe('request queue', () => {
  const fakeClock = () => {
    let t = 0;
    const waits: number[] = [];
    return { now: () => t, sleep: async (ms: number) => { waits.push(ms); t += ms; }, waits };
  };
  it('spaces requests and runs them one at a time', async () => {
    const c = fakeClock();
    const q = new RequestQueue({ minSpacingMs: 750, maxRequests: 10, retries: 0, backoffMs: 100, ...c });
    let active = 0;
    let peak = 0;
    const task = async () => { active++; peak = Math.max(peak, active); await Promise.resolve(); active--; return 1; };
    await Promise.all([q.run(task), q.run(task), q.run(task)]);
    expect(peak).toBe(1);
    expect(c.waits).toEqual([750, 750]);
  });
  it('backs off exponentially on transient errors', async () => {
    const c = fakeClock();
    const q = new RequestQueue({ minSpacingMs: 0, maxRequests: 10, retries: 2, backoffMs: 100, ...c });
    let n = 0;
    await expect(q.run(async () => { if (n++ < 2) throw new TransientError('x'); return 'ok'; })).resolves.toBe('ok');
    expect(c.waits).toEqual([100, 200]);
  });
  it('stops everything after a session expiry', async () => {
    const q = new RequestQueue({ minSpacingMs: 0, maxRequests: 10, retries: 2, backoffMs: 0, ...fakeClock() });
    await expect(q.run(async () => { throw new SessionExpiredError('e'); })).rejects.toBeInstanceOf(SessionExpiredError);
    await expect(q.run(async () => 'later')).rejects.toBeInstanceOf(SessionExpiredError);
  });
  it('enforces a per-sync request cap', async () => {
    const q = new RequestQueue({ minSpacingMs: 0, maxRequests: 1, retries: 0, backoffMs: 0, ...fakeClock() });
    await q.run(async () => 1);
    await expect(q.run(async () => 2)).rejects.toBeInstanceOf(RateLimitError);
  });
});

describe('parser registry', () => {
  it('has a parser for every module and none verified yet', () => {
    expect(Object.keys(PARSERS).sort()).toEqual(['assignments', 'attendance', 'attendanceHistory', 'calendar', 'courses', 'exams', 'grades', 'marks', 'profile', 'semesters', 'timetable']);
    expect(verifiedModules()).toEqual([]);
    expect([...VERIFIED_MODULES]).toEqual([]);
  });
});

describe('portal client', () => {
  const testParser: ModuleParser = {
    module: 'attendance',
    verified: true,
    todo: '',
    request: () => ({ method: 'GET', path: '/test/attendance' }),
    parse: (doc, ctx) =>
      [...doc.querySelectorAll('tr.row')].map((tr) => {
        const [code, a, t] = [...tr.querySelectorAll('td')].map((td) => td.textContent!.trim());
        return { courseId: code, attended: Number(a), total: Number(t), portalPercentage: null, meta: ctx.meta(code!) };
      }),
  };
  const parsers = { ...PARSERS, attendance: testParser };
  const page = '<table><tr class="row"><td>X101</td><td>36</td><td>40</td></tr></table>';
  const deps = (fetchImpl: typeof fetch) => ({
    fetch: fetchImpl,
    parseHtml: (s: string) => html(s),
    readCsrf: () => null,
    parsers,
    queue: new RequestQueue({ minSpacingMs: 0, maxRequests: 5, retries: 1, backoffMs: 0, sleep: async () => {} }),
    now: () => new Date('2026-12-03T10:00:00Z'),
  });
  const fakeRes = (body: string, url: string, status = 200) => ({ ok: status >= 200 && status < 300, status, url, text: async () => body }) as unknown as Response;
  const ok = (body: string, url = 'https://vtopcc.vit.ac.in/test/attendance', status = 200) => (async () => fakeRes(body, url, status)) as unknown as typeof fetch;

  it('never runs an unverified parser and never fetches for it', async () => {
    let called = false;
    const res = await fetchModule('timetable', null, deps((async () => { called = true; return new Response(''); }) as typeof fetch));
    expect(res).toMatchObject({ ok: false, code: 'UNSUPPORTED' });
    expect(called).toBe(false);
  });

  it('fetches same-origin with the session cookie policy and returns schema-valid records', async () => {
    let seen: { url: string; init?: RequestInit } | null = null;
    const f = (async (url: string, init?: RequestInit) => { seen = { url, init }; return fakeRes(page, url); }) as unknown as typeof fetch;
    const res = await fetchModule('attendance', 'SEM1', deps(f));
    expect(seen!.url).toBe('https://vtopcc.vit.ac.in/test/attendance');
    expect(seen!.init?.credentials).toBe('same-origin');
    expect(res.ok).toBe(true);
    const records = (res as { records: unknown[] }).records;
    expect(AttendanceSummarySchema.safeParse(records[0]).success).toBe(true);
    expect((records[0] as { meta: { sourcePortal: string } }).meta.sourcePortal).toBe('vtopcc');
  });

  it('maps 401/403 to REAUTH', async () => {
    expect(await fetchModule('attendance', null, deps(ok('', undefined, 403)))).toMatchObject({ ok: false, code: 'REAUTH' });
  });

  it('maps repeated 5xx to NETWORK after retrying', async () => {
    expect(await fetchModule('attendance', null, deps(ok('', undefined, 503)))).toMatchObject({ ok: false, code: 'NETWORK' });
  });

  it('maps parser exceptions to PORTAL_CHANGED', async () => {
    const broken = { ...parsers, attendance: { ...testParser, parse: () => { throw new Error('table missing'); } } };
    const res = await fetchModule('attendance', null, { ...deps(ok(page)), parsers: broken });
    expect(res).toMatchObject({ ok: false, code: 'PORTAL_CHANGED' });
  });
});
