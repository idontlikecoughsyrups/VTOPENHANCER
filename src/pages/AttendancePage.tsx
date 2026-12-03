import { Calculator, ChevronLeft, ChevronRight, Info, PieChart } from 'lucide-react';
import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { Card, CardHeader, EmptyState, Notice, PageHeader, ProgressBar, Segmented } from '@/components/common/ui';
import { StandingBadge, attendanceTone } from '@/components/common/status';
import { useAttendanceRows } from '@/hooks/useAcademic';
import { attendanceInsight, calculateAttendance } from '@/services/attendance/calculator';
import { useData } from '@/stores/dataStore';
import { useSettings } from '@/stores/settingsStore';
import type { AttendanceStatus } from '@/types/models';
import { TrendChart } from '@/components/attendance/TrendChart';
import { ChangesCard } from '@/components/common/ChangesCard';
import { weeklyTrend } from '@/services/sync/changes';
import { formatDate, parseISODate, toISODate } from '@/utils/date';
import { pct } from '@/utils/format';

const TARGETS = ['0.75', '0.8', '0.85', '0.9'] as const;

function TargetControls() {
  const target = useSettings((s) => s.attendanceTarget);
  const buffer = useSettings((s) => s.safetyBuffer);
  const update = useSettings((s) => s.update);
  const value = (TARGETS as readonly string[]).includes(String(target)) ? (String(target) as (typeof TARGETS)[number]) : '0.75';
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Segmented label="Attendance target" value={value} onChange={(v) => update({ attendanceTarget: Number(v) })} options={TARGETS.map((t) => ({ value: t, label: `${Math.round(Number(t) * 100)}%` }))} />
      <label className="flex items-center gap-2 text-sm">
        <span className="muted">Buffer</span>
        <input type="number" min={0} max={20} value={buffer} onChange={(e) => update({ safetyBuffer: Math.max(0, Math.min(20, Math.trunc(Number(e.target.value) || 0))) })} className="input w-16" aria-label="Safety buffer in sessions" />
      </label>
    </div>
  );
}

function CourseTable({ selected, onSelect }: { selected: string | null; onSelect: (id: string) => void }) {
  const { rows } = useAttendanceRows();
  const targetPct = Math.round(useSettings((s) => s.attendanceTarget) * 100);
  return (
    <>
      {/* Desktop table */}
      <div className="card hidden overflow-x-auto lg:block">
        <table className="w-full text-sm">
          <caption className="sr-only">Attendance by course</caption>
          <thead className="text-left text-xs muted">
            <tr className="border-b border-slate-100 dark:border-slate-800">
              <th className="px-5 py-3 font-medium">Course</th>
              <th className="px-3 py-3 font-medium">Attended</th>
              <th className="w-48 px-3 py-3 font-medium">Attendance</th>
              <th className="px-3 py-3 font-medium">Can miss</th>
              <th className="px-3 py-3 font-medium">To recover</th>
              <th className="px-5 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.course.id} onClick={() => onSelect(r.course.id)} className={clsx('cursor-pointer border-b border-slate-50 last:border-0 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40', selected === r.course.id && 'bg-accent-50/60 dark:bg-accent-600/10')}>
                <td className="px-5 py-3">
                  <button className="text-left" onClick={() => onSelect(r.course.id)}>
                    <p className="font-medium">{r.course.title}</p>
                    <p className="text-xs muted">{r.course.code} · {r.course.faculty ?? 'Faculty not listed'}</p>
                  </button>
                </td>
                <td className="px-3 py-3 font-mono">{r.attended}/{r.total}</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2">
                    <span className="w-14 font-medium">{pct(r.result.percentage)}</span>
                    <ProgressBar value={r.result.percentage} marker={targetPct} tone={attendanceTone(r.result.standing)} label={`${r.course.title} attendance`} />
                  </div>
                  {r.portalPercentage !== null && <p className="mt-0.5 text-[11px] muted">Portal shows {r.portalPercentage}%</p>}
                </td>
                <td className="px-3 py-3">{r.result.maxMisses}<span className="text-xs muted"> ({r.result.conservativeMisses} safe)</span></td>
                <td className="px-3 py-3">{r.result.sessionsToRecover ?? '—'}</td>
                <td className="px-5 py-3"><StandingBadge standing={r.result.standing} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Mobile and tablet cards */}
      <ul className="grid gap-3 sm:grid-cols-2 lg:hidden">
        {rows.map((r) => (
          <li key={r.course.id}>
            <button onClick={() => onSelect(r.course.id)} className={clsx('card w-full p-4 text-left', selected === r.course.id && 'ring-2 ring-accent-600')}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.course.title}</p>
                  <p className="text-xs muted">{r.course.code} · {r.attended}/{r.total}</p>
                </div>
                <StandingBadge standing={r.result.standing} />
              </div>
              <div className="mt-3 flex items-center gap-2">
                <span className="w-14 text-sm font-semibold">{pct(r.result.percentage)}</span>
                <ProgressBar value={r.result.percentage} marker={targetPct} tone={attendanceTone(r.result.standing)} label={`${r.course.title} attendance`} />
              </div>
              <p className="mt-2 text-xs muted">{attendanceInsight(r.result, targetPct)}</p>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

const STATUS_STYLE: Record<AttendanceStatus, { label: string; cls: string }> = {
  present: { label: 'Present', cls: 'bg-emerald-500 text-white' },
  absent: { label: 'Absent', cls: 'bg-red-500 text-white' },
  'on-duty': { label: 'On duty', cls: 'bg-blue-500 text-white' },
  leave: { label: 'Leave', cls: 'bg-violet-500 text-white' },
  holiday: { label: 'Holiday', cls: 'bg-slate-300 text-slate-700 dark:bg-slate-600 dark:text-slate-100' },
  unverified: { label: 'Not yet posted', cls: 'bg-white text-slate-500 ring-1 ring-dashed ring-slate-300 dark:bg-slate-800' },
};

function HistoryPanel({ courseId }: { courseId: string }) {
  const history = useData((s) => s.dataset.attendanceHistory);
  const { rows } = useAttendanceRows();
  const row = rows.find((r) => r.course.id === courseId);
  const targetPct = Math.round(useSettings((s) => s.attendanceTarget) * 100);
  const records = useMemo(() => history.filter((h) => h.courseId === courseId), [history, courseId]);
  const lastVerified = [...records].reverse().find((r) => r.status !== 'unverified') ?? records[records.length - 1];
  const latest = lastVerified ? parseISODate(lastVerified.date) : new Date();
  const [month, setMonth] = useState(() => new Date(latest.getFullYear(), latest.getMonth(), 1));

  const byDate = useMemo(() => {
    const m = new Map<string, AttendanceStatus[]>();
    for (const r of records) m.set(r.date, [...(m.get(r.date) ?? []), r.status]);
    return m;
  }, [records]);

  const monthly = useMemo(() => {
    const out = new Map<string, Record<AttendanceStatus, number>>();
    for (const r of records) {
      const k = r.date.slice(0, 7);
      const o = out.get(k) ?? { present: 0, absent: 0, 'on-duty': 0, leave: 0, holiday: 0, unverified: 0 };
      o[r.status]++;
      out.set(k, o);
    }
    return [...out.entries()];
  }, [records]);

  if (!row) return null;
  const firstWeekday = (month.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  const odCount = records.filter((r) => r.status === 'on-duty').length;

  return (
    <Card>
      <CardHeader icon={PieChart} title={row.course.title} subtitle={`${row.course.code} · ${row.course.slot ?? ''}`} action={<StandingBadge standing={row.result.standing} />} />
      <p className="mb-4 text-sm">{attendanceInsight(row.result, targetPct)}</p>
      <dl className="mb-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div><dt className="text-xs muted">Attendance</dt><dd className="text-lg font-semibold">{pct(row.result.percentage)}</dd></div>
        <div><dt className="text-xs muted">Theoretical misses</dt><dd className="text-lg font-semibold">{row.result.maxMisses}</dd></div>
        <div><dt className="text-xs muted">Recommended misses</dt><dd className="text-lg font-semibold">{row.result.conservativeMisses}</dd></div>
        <div><dt className="text-xs muted">On-duty records</dt><dd className="text-lg font-semibold">{odCount}</dd></div>
      </dl>

      {!records.length ? (
        <EmptyState icon={PieChart} title="Day-wise history not available">Only the summary was synced for this course.</EmptyState>
      ) : (
        <>
          <div className="mx-auto max-w-md">
          <div className="mb-2 flex items-center justify-between">
            <button className="btn-ghost px-2" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft className="size-4" /></button>
            <p className="text-sm font-medium">{formatDate(month, { month: 'long', year: 'numeric' })}</p>
            <button className="btn-ghost px-2" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month"><ChevronRight className="size-4" /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] muted" aria-hidden>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i}>{d}</div>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1" role="grid" aria-label="Attendance calendar">
            {cells.map((d, i) => {
              if (!d) return <div key={i} />;
              const st = byDate.get(toISODate(d));
              const primary = st?.includes('absent') ? 'absent' : st?.[0];
              return (
                <div key={i} role="gridcell" title={st ? `${formatDate(d)}: ${st.map((s) => STATUS_STYLE[s].label).join(', ')}` : formatDate(d)} className={clsx('relative grid aspect-square place-items-center rounded-lg text-xs', primary ? STATUS_STYLE[primary].cls : 'text-slate-400')}>
                  {d.getDate()}
                  {st && st.length > 1 && <span className="absolute right-1 bottom-0.5 text-[9px]">×{st.length}</span>}
                  {st && <span className="sr-only">{st.map((s) => STATUS_STYLE[s].label).join(', ')}</span>}
                </div>
              );
            })}
          </div>
          </div>
          <ul className="mt-3 flex flex-wrap gap-3 text-xs">
            {(Object.keys(STATUS_STYLE) as AttendanceStatus[]).map((s) => (
              <li key={s} className="flex items-center gap-1.5"><span className={clsx('size-3 rounded', STATUS_STYLE[s].cls)} />{STATUS_STYLE[s].label}</li>
            ))}
          </ul>

          <h3 className="mt-6 mb-1 text-sm font-semibold">Attendance trend</h3>
          <p className="mb-2 text-xs muted">Cumulative % at the end of each week, derived from day-wise records (present and on-duty counted as attended).</p>
          <TrendChart points={weeklyTrend(records)} target={targetPct} label={row.course.title} />

          <h3 className="mt-6 mb-2 text-sm font-semibold">Monthly summary</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs muted"><tr><th className="py-1 font-medium">Month</th><th className="font-medium">Present</th><th className="font-medium">Absent</th><th className="font-medium">OD</th><th className="font-medium">Not posted</th></tr></thead>
              <tbody>
                {monthly.map(([k, o]) => (
                  <tr key={k} className="border-t border-slate-100 dark:border-slate-800"><td className="py-1.5">{formatDate(`${k}-01`, { month: 'short', year: 'numeric' })}</td><td>{o.present}</td><td>{o.absent}</td><td>{o['on-duty']}</td><td>{o.unverified}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

function WhatIfCalculator() {
  const target = useSettings((s) => s.attendanceTarget);
  const buffer = useSettings((s) => s.safetyBuffer);
  const [a, setA] = useState('36');
  const [t, setT] = useState('40');
  const [tg, setTg] = useState(String(Math.round(target * 100)));
  const r = calculateAttendance({ attended: Number(a), total: Number(t), target: Number(tg) / 100, safetyBuffer: buffer });
  return (
    <Card>
      <CardHeader icon={Calculator} title="Attendance calculator" subtitle="Try any numbers" />
      <div className="grid grid-cols-3 gap-3">
        <label className="text-xs muted">Attended<input className="input mt-1" inputMode="numeric" value={a} onChange={(e) => setA(e.target.value)} /></label>
        <label className="text-xs muted">Total<input className="input mt-1" inputMode="numeric" value={t} onChange={(e) => setT(e.target.value)} /></label>
        <label className="text-xs muted">Target %<input className="input mt-1" inputMode="numeric" value={tg} onChange={(e) => setTg(e.target.value)} /></label>
      </div>
      <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60" aria-live="polite">
        {r.error ? (
          <p className="text-red-600">{r.error}</p>
        ) : (
          <>
            <p className="font-medium">{pct(r.percentage, 2)} · <StandingBadge standing={r.standing} /></p>
            <p className="mt-1">{attendanceInsight(r, Number(tg))}</p>
            {r.maxMisses > 0 && <p className="mt-1 muted">With a {buffer}-session buffer: {r.conservativeMisses}.</p>}
          </>
        )}
      </div>
    </Card>
  );
}

function RulesNote() {
  return (
    <details className="card p-5 text-sm">
      <summary className="flex cursor-pointer items-center gap-2 font-medium"><Info className="size-4 text-accent-600" aria-hidden /> How these numbers are calculated</summary>
      <div className="mt-3 space-y-2 muted">
        <p>A = attended, T = total recorded sessions, R = target (e.g. 0.75). Percentage = A ÷ T × 100.</p>
        <p>Maximum consecutive misses (when at or above target) = floor(A ÷ R − T), never below zero.</p>
        <p>Sessions to recover (when below target) = ceil((R × T − A) ÷ (1 − R)), attending every session.</p>
        <p>Counts come straight from the source's attended/total figures. We do not reinterpret on-duty or leave records; how they count is whatever the source reports. Records marked "not yet posted" are not treated as absences.</p>
        <p>The 75% default is provisional and not verified VIT policy. Check the regulations that apply to you.</p>
      </div>
    </details>
  );
}

export function AttendancePage() {
  const { rows, overview } = useAttendanceRows();
  const [selected, setSelected] = useState<string | null>(null);
  const current = selected ?? rows.find((r) => r.result.standing === 'below-target')?.course.id ?? rows[0]?.course.id ?? null;
  return (
    <>
      <PageHeader
        title="Attendance"
        description={rows.length ? `Weighted overall ${pct(overview.weightedPercentage)} across ${overview.courseCount} courses` : undefined}
        actions={<TargetControls />}
      />
      {!rows.length ? (
        <Card><EmptyState icon={PieChart} title="Attendance not available">Attendance has not been synced from your data source.</EmptyState></Card>
      ) : (
        <div className="space-y-4">
          <Notice tone="neutral" icon={Info}>Skip and recovery numbers are estimates from the latest synced counts, not a guarantee of exam eligibility.</Notice>
          <CourseTable selected={current} onSelect={setSelected} />
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">{current && <HistoryPanel key={current} courseId={current} />}</div>
            <div className="space-y-4">
              <ChangesCard only="attendance" />
              <WhatIfCalculator />
              <RulesNote />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

