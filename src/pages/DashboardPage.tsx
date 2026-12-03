import { Activity, AlertTriangle, CalendarClock, CheckCircle2, Clock, GraduationCap, PieChart, RefreshCw, ShieldAlert, Wifi, WifiOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { Badge, Card, CardHeader, EmptyState, Notice, ProgressBar } from '@/components/common/ui';
import { FreshnessBadge, SYNC_STATUS, StandingBadge } from '@/components/common/status';
import { useAttendanceRows, useFreshness } from '@/hooks/useAcademic';
import { useNow } from '@/hooks/useNow';
import { useOnline } from '@/hooks/useOnline';
import { useSyncAction } from '@/hooks/useSyncAction';
import { scheduleFor, upcomingItems, type UpcomingKind } from '@/services/insights';
import { computeGpa } from '@/services/gpa/gpa';
import { MODULE_LABEL } from '@/services/vtop/types';
import { useData } from '@/stores/dataStore';
import { useSettings } from '@/stores/settingsStore';
import { formatDate, formatDuration, formatTime, greeting, relativeDays, relativeTime } from '@/utils/date';
import { maskRegNo, pct, plural } from '@/utils/format';
import type { SyncModule } from '@/types/models';
import { SemesterSwitcher } from '@/components/common/SemesterSwitcher';
import { hasChanges } from '@/services/sync/changes';

function Header() {
  const now = useNow();
  const profile = useData((s) => s.dataset.profile);
  const semesters = useData((s) => s.dataset.semesters);
  const last = useData((s) => s.lastSuccessfulSync);
  const freshness = useFreshness(now);
  const online = useOnline();
  const mode = useData((s) => s.mode);
  const { run, syncing, canSync, error } = useSyncAction();
  const syncedSem = useData((s) => s.syncedSemesterId);
  const sem = semesters.find((s) => s.id === (syncedSem ?? profile?.currentSemesterId));
  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm muted">{greeting(now)},</p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{profile?.name ?? 'Student'}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm muted">
            {profile && <span className="font-mono">{maskRegNo(profile.registrationNumber)}</span>}
            {sem && <span>· {sem.name}</span>}
            {profile?.academicYear && <span>· AY {profile.academicYear}</span>}
          </div>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <SemesterSwitcher className="py-1 text-xs" />
            <FreshnessBadge freshness={freshness} />
            <span className="text-xs muted">{last ? `Last sync ${relativeTime(last, now)}` : 'Never synced'}</span>
          </div>
          <button className="btn-primary" onClick={() => void run()} disabled={!canSync || syncing || (!online && mode === 'vtopcc')}>
            <RefreshCw className={syncing ? 'size-4 animate-spin' : 'size-4'} aria-hidden /> {syncing ? 'Syncing…' : 'Sync now'}
          </button>
        </div>
      </div>
      {error && <Notice tone="red" icon={AlertTriangle} className="mt-4">{error}</Notice>}
      {freshness === 'sample' && (
        <Notice tone="purple" className="mt-4">
          You are viewing <strong>sample data</strong> for a fictional student. Names, rooms and dates are made up. Connect VTOP or import a file in Settings to see your own records.
        </Notice>
      )}
    </div>
  );
}

function AttendanceCard() {
  const { rows, overview } = useAttendanceRows();
  const target = Math.round(useSettings((s) => s.attendanceTarget) * 100);
  if (!rows.length)
    return (
      <Card>
        <CardHeader icon={PieChart} title="Overall attendance" />
        <EmptyState icon={PieChart} title="Attendance not available">No attendance records have been synced.</EmptyState>
      </Card>
    );
  return (
    <Card>
      <CardHeader icon={PieChart} title="Overall attendance" action={<Link to="/attendance" className="text-xs font-medium text-accent-600">Details</Link>} />
      <div className="flex items-end gap-3">
        <p className="text-4xl font-semibold tracking-tight">{pct(overview.weightedPercentage)}</p>
        <p className="pb-1 text-xs muted">weighted<br />{overview.attended}/{overview.total} sessions</p>
      </div>
      <div className="mt-3">
        <ProgressBar value={overview.weightedPercentage} marker={target} label="Overall attendance" />
      </div>
      <p className="mt-2 text-xs muted">Simple average of courses: {pct(overview.simpleAverage)} (each course counted equally)</p>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60"><dt className="text-[11px] muted">Courses</dt><dd className="text-lg font-semibold">{overview.courseCount}</dd></div>
        <div className="rounded-xl bg-red-50 p-2 dark:bg-red-500/10"><dt className="text-[11px] text-red-700 dark:text-red-300">Below {target}%</dt><dd className="text-lg font-semibold text-red-700 dark:text-red-300">{overview.belowTarget}</dd></div>
        <div className="rounded-xl bg-amber-50 p-2 dark:bg-amber-500/10"><dt className="text-[11px] text-amber-800 dark:text-amber-300">Need attention</dt><dd className="text-lg font-semibold text-amber-800 dark:text-amber-300">{overview.needsAttention}</dd></div>
      </dl>
    </Card>
  );
}

function SkipCard() {
  const { rows, overview } = useAttendanceRows();
  const buffer = useSettings((s) => s.safetyBuffer);
  const top = [...rows].sort((a, b) => a.result.maxMisses - b.result.maxMisses).slice(0, 4);
  return (
    <Card>
      <CardHeader icon={ShieldAlert} title="Classes you can still miss" />
      <div className="flex items-end gap-4">
        <div>
          <p className="text-4xl font-semibold tracking-tight">{overview.totalSkips}</p>
          <p className="text-xs muted">theoretical, all courses</p>
        </div>
        <div className="pb-1">
          <p className="text-xl font-semibold text-slate-700 dark:text-slate-300">{overview.totalConservativeSkips}</p>
          <p className="text-xs muted">with {buffer}-session buffer</p>
        </div>
      </div>
      <ul className="mt-4 space-y-2">
        {top.map((r) => (
          <li key={r.course.id} className="flex items-center justify-between gap-2 text-sm">
            <span className="truncate">{r.course.title}</span>
            <span className="shrink-0 font-medium">{r.result.standing === 'below-target' ? <Badge tone="red">+{r.result.sessionsToRecover} to recover</Badge> : plural(r.result.maxMisses, 'miss', 'misses')}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[11px] leading-snug muted">Estimates from the latest synced counts, not a guarantee of exam eligibility. Skips are per course and do not transfer between courses.</p>
    </Card>
  );
}

function TodayCard() {
  const now = useNow();
  const dataset = useData((s) => s.dataset);
  const { classes, free } = useMemo(() => scheduleFor(dataset, now, now), [dataset, now]);
  const focus = classes.find((c) => c.state === 'current') ?? classes.find((c) => c.state === 'next');
  return (
    <Card className="md:col-span-2 xl:col-span-1">
      <CardHeader icon={Clock} title="Today's timetable" subtitle={formatDate(now, { weekday: 'long', day: 'numeric', month: 'long' })} action={<Link to="/timetable" className="text-xs font-medium text-accent-600">Week</Link>} />
      {!dataset.timetable.length ? (
        <EmptyState icon={Clock} title="Timetable not available" />
      ) : !classes.length ? (
        <EmptyState icon={CheckCircle2} title="No classes today" />
      ) : (
        <>
          {focus ? (
            <div className="mb-4 rounded-xl bg-accent-50 p-3 dark:bg-accent-600/10">
              <p className="text-xs font-medium text-accent-700 dark:text-accent-500">
                {focus.state === 'current' ? 'Happening now' : `Next class · in ${formatDuration(focus.minutesUntil)}`}
              </p>
              <p className="mt-0.5 font-semibold">{focus.course?.title ?? focus.entry.courseId}</p>
              <p className="text-sm muted">
                {focus.course?.code} · {formatTime(focus.entry.startTime)}–{formatTime(focus.entry.endTime)} · {focus.entry.venue ?? 'Room not listed'} · {focus.entry.slot}
              </p>
              {focus.course?.faculty && <p className="text-xs muted">{focus.course.faculty}</p>}
            </div>
          ) : (
            <p className="mb-4 text-sm muted">All classes for today are done.</p>
          )}
          <ol className="space-y-1.5">
            {classes.map((c) => (
              <li key={`${c.entry.courseId}-${c.entry.startTime}`} className={`flex items-center gap-3 text-sm ${c.state === 'done' ? 'opacity-50' : ''}`}>
                <span className="w-16 shrink-0 font-mono text-xs muted">{c.entry.startTime}</span>
                <span className="truncate">{c.course?.title}</span>
                <span className="ml-auto shrink-0 text-xs muted">{c.entry.venue}</span>
              </li>
            ))}
          </ol>
          {free.length > 0 && (
            <p className="mt-3 text-xs muted">Free: {free.map((f) => `${f.start}–${f.end}`).join(', ')}</p>
          )}
        </>
      )}
    </Card>
  );
}

const KIND_TONE: Record<UpcomingKind, Parameters<typeof Badge>[0]['tone']> = {
  exam: 'red',
  assignment: 'amber',
  calendar: 'blue',
  holiday: 'green',
  registration: 'purple',
  reminder: 'neutral',
};
const KIND_LABEL: Record<UpcomingKind, string> = { exam: 'Exam', assignment: 'Due', calendar: 'Academic', holiday: 'Holiday', registration: 'Registration', reminder: 'Reminder' };

function UpcomingCard() {
  const now = useNow(60_000);
  const dataset = useData((s) => s.dataset);
  const reminders = useData((s) => s.reminders);
  const items = useMemo(() => upcomingItems(dataset, reminders, now, 21).slice(0, 7), [dataset, reminders, now]);
  return (
    <Card>
      <CardHeader icon={CalendarClock} title="Upcoming" subtitle="Next 3 weeks" action={<Link to="/calendar" className="text-xs font-medium text-accent-600">Calendar</Link>} />
      {!items.length ? (
        <EmptyState icon={CalendarClock} title="Nothing in the next three weeks" />
      ) : (
        <ul className="space-y-3">
          {items.map((i) => (
            <li key={i.id}>
              <Link to={i.link} className="flex items-start gap-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <div className="w-14 shrink-0 text-center">
                  <p className="text-[11px] uppercase muted">{formatDate(i.date, { month: 'short' })}</p>
                  <p className="text-lg leading-none font-semibold">{formatDate(i.date, { day: 'numeric' })}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{i.title}</p>
                  <p className="text-xs muted">{relativeDays(i.date, now)}{i.subtitle ? ` · ${i.subtitle}` : ''}</p>
                </div>
                <Badge tone={KIND_TONE[i.kind]}>{KIND_LABEL[i.kind]}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function PerformanceCard() {
  const dataset = useData((s) => s.dataset);
  const latest = useMemo(
    () =>
      dataset.assessments
        .filter((a) => a.obtained !== null)
        .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
        .slice(0, 4),
    [dataset.assessments],
  );
  const cgpa = useMemo(
    () => computeGpa(dataset.grades.map((g) => ({ courseCode: g.courseCode, credits: g.credits, grade: g.grade, origin: 'actual' as const }))),
    [dataset.grades],
  );
  return (
    <Card>
      <CardHeader icon={GraduationCap} title="Academic performance" action={<Link to="/marks" className="text-xs font-medium text-accent-600">Marks</Link>} />
      <div className="mb-4 flex items-end gap-2">
        <p className="text-4xl font-semibold tracking-tight">{cgpa.gpa?.toFixed(2) ?? '—'}</p>
        <p className="pb-1 text-xs muted">CGPA estimate<br />{cgpa.totalCredits} graded credits</p>
      </div>
      {cgpa.gpa !== null && <p className="-mt-2 mb-3 text-[11px] muted">Calculated from synced grades using an assumed grade-point scale. Not an official CGPA.</p>}
      {latest.length ? (
        <ul className="space-y-2">
          {latest.map((a) => {
            const c = dataset.courses.find((x) => x.id === a.courseId);
            const p = (a.obtained! / a.maxMarks) * 100;
            return (
              <li key={a.id} className="text-sm">
                <div className="flex justify-between gap-2">
                  <span className="truncate">{a.name} · <span className="muted">{c?.code}</span></span>
                  <span className="font-medium">{a.obtained}/{a.maxMarks}</span>
                </div>
                <div className="mt-1"><ProgressBar value={p} tone={p >= 75 ? 'green' : p >= 50 ? 'blue' : 'amber'} label={`${a.name} score`} /></div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm muted">No published marks yet.</p>
      )}
    </Card>
  );
}

function SyncCard() {
  const now = useNow();
  const online = useOnline();
  const outcomes = useData((s) => s.moduleOutcomes);
  const logs = useData((s) => s.syncLogs);
  const last = useData((s) => s.lastSuccessfulSync);
  const changes = useData((s) => s.lastChanges);
  const problems = (Object.entries(outcomes) as [SyncModule, (typeof outcomes)[SyncModule]][]).filter(([, o]) => o && o.status !== 'synced');
  return (
    <Card>
      <CardHeader icon={Activity} title="Sync status" />
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between"><dt className="muted">Connection</dt><dd className="flex items-center gap-1.5">{online ? <><Wifi className="size-4 text-emerald-600" aria-hidden /> Online</> : <><WifiOff className="size-4 text-amber-600" aria-hidden /> Offline</>}</dd></div>
        <div className="flex justify-between"><dt className="muted">Last successful sync</dt><dd>{last ? relativeTime(last, now) : 'Never'}</dd></div>
        <div className="flex justify-between"><dt className="muted">Records updated</dt><dd>{logs[0]?.recordsUpdated ?? 0}</dd></div>
        {hasChanges(changes) && <div className="flex justify-between"><dt className="muted">Last changes</dt><dd>{changes!.attendance.length} attendance · {changes!.marks.length} marks · {changes!.timetable.length} timetable</dd></div>}
      </dl>
      <div className="mt-4">
        {problems.length === 0 ? (
          <p className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="size-4" aria-hidden /> All modules synced</p>
        ) : (
          <ul className="space-y-1.5">
            {problems.map(([m, o]) => (
              <li key={m} className="flex items-center justify-between gap-2 text-sm">
                <span>{MODULE_LABEL[m]}</span>
                <Badge tone={SYNC_STATUS[o!.status].tone}>{SYNC_STATUS[o!.status].label}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
      {!online && <p className="mt-3 text-xs muted">You are offline. Showing data saved on this device.</p>}
    </Card>
  );
}

function AttentionList() {
  const { rows } = useAttendanceRows();
  const flagged = rows.filter((r) => ['below-target', 'critical', 'attention'].includes(r.result.standing));
  if (!flagged.length) return null;
  return (
    <Card className="md:col-span-2 xl:col-span-3">
      <CardHeader icon={AlertTriangle} title="Courses needing attention" />
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {flagged.map((r) => (
          <li key={r.course.id} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><p className="truncate text-sm font-medium">{r.course.title}</p><p className="text-xs muted">{r.course.code} · {r.attended}/{r.total}</p></div>
              <StandingBadge standing={r.result.standing} />
            </div>
            <p className="mt-2 text-sm">{pct(r.result.percentage)}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function DashboardPage() {
  return (
    <>
      <Header />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <AttendanceCard />
        <SkipCard />
        <TodayCard />
        <UpcomingCard />
        <PerformanceCard />
        <SyncCard />
        <AttentionList />
      </div>
    </>
  );
}
