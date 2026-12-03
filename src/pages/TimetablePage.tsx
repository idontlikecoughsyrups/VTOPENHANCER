import clsx from 'clsx';
import { Clock, Coffee, MapPin, User } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Card, EmptyState, PageHeader, Segmented } from '@/components/common/ui';
import { useNow } from '@/hooks/useNow';
import { scheduleFor, type ScheduledClass } from '@/services/insights';
import { useData } from '@/stores/dataStore';
import { ChangesCard } from '@/components/common/ChangesCard';
import { WEEKDAYS, WEEKDAY_LABEL, addDays, formatDuration, formatTime, minutesOf, weekdayOf } from '@/utils/date';
import type { Weekday } from '@/types/models';

function ClassCard({ c, compact }: { c: ScheduledClass; compact?: boolean }) {
  return (
    <div className={clsx('rounded-xl p-3 ring-1', c.state === 'current' ? 'bg-accent-50 ring-accent-600 dark:bg-accent-600/10' : c.state === 'next' ? 'bg-white ring-accent-500/50 dark:bg-slate-900' : 'bg-white ring-slate-200 dark:bg-slate-900 dark:ring-slate-800', c.state === 'done' && 'opacity-55')}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-mono muted">{formatTime(c.entry.startTime)} – {formatTime(c.entry.endTime)}</p>
        {c.state === 'current' && <Badge tone="blue">Now</Badge>}
        {c.state === 'next' && <Badge tone="neutral">Next · {formatDuration(c.minutesUntil)}</Badge>}
      </div>
      <p className="mt-1 font-medium leading-snug">{c.course?.title ?? c.entry.courseId}</p>
      <p className="text-xs muted">{c.course?.code} · {c.entry.slot ?? 'Slot not listed'}</p>
      {!compact && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs muted">
          <span className="flex items-center gap-1"><MapPin className="size-3" aria-hidden />{c.entry.venue ?? 'Room not listed'}</span>
          {c.course?.faculty && <span className="flex items-center gap-1"><User className="size-3" aria-hidden />{c.course.faculty}</span>}
        </div>
      )}
      {compact && <p className="mt-1 text-xs muted">{c.entry.venue ?? 'Room not listed'}</p>}
    </div>
  );
}

function DayView({ date, now }: { date: Date; now: Date }) {
  const dataset = useData((s) => s.dataset);
  const { classes, free } = useMemo(() => scheduleFor(dataset, date, now), [dataset, date, now]);
  if (!classes.length) return <Card><EmptyState icon={Coffee} title={`No classes on ${WEEKDAY_LABEL[weekdayOf(date)]}`} /></Card>;
  const items: ({ type: 'class'; c: ScheduledClass } | { type: 'free'; start: string; end: string; minutes: number })[] = [];
  classes.forEach((c) => {
    const f = free.find((x) => x.end === c.entry.startTime);
    if (f) items.push({ type: 'free', ...f });
    items.push({ type: 'class', c });
  });
  return (
    <ol className="space-y-2">
      {items.map((it, i) =>
        it.type === 'class' ? (
          <li key={i}><ClassCard c={it.c} /></li>
        ) : (
          <li key={i} className="flex items-center gap-2 px-3 py-1 text-xs muted"><Coffee className="size-3.5" aria-hidden /> Free {formatTime(it.start)} – {formatTime(it.end)} ({formatDuration(it.minutes)})</li>
        ),
      )}
    </ol>
  );
}

function WeekView({ now }: { now: Date }) {
  const dataset = useData((s) => s.dataset);
  const monday = addDays(now, -((now.getDay() + 6) % 7));
  const days = WEEKDAYS.filter((d) => d !== 'SUN' && (d !== 'SAT' || dataset.timetable.some((t) => t.day === 'SAT')));
  return (
    <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
      {days.map((d) => {
        const date = addDays(monday, WEEKDAYS.indexOf(d));
        const { classes } = scheduleFor(dataset, date, now);
        const isToday = weekdayOf(now) === d;
        return (
          <section key={d} aria-label={WEEKDAY_LABEL[d]}>
            <h2 className={clsx('mb-2 text-sm font-semibold', isToday && 'text-accent-600')}>{WEEKDAY_LABEL[d]}{isToday && ' · Today'}</h2>
            <div className="space-y-2">
              {classes.length ? classes.map((c, i) => <ClassCard key={i} c={c} compact />) : <p className="text-xs muted">No classes</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function FullView() {
  const dataset = useData((s) => s.dataset);
  const rows = [...dataset.timetable].sort((a, b) => WEEKDAYS.indexOf(a.day) - WEEKDAYS.indexOf(b.day) || minutesOf(a.startTime) - minutesOf(b.startTime));
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Full timetable</caption>
        <thead className="text-left text-xs muted"><tr className="border-b border-slate-100 dark:border-slate-800"><th className="px-5 py-3 font-medium">Day</th><th className="px-3 py-3 font-medium">Time</th><th className="px-3 py-3 font-medium">Course</th><th className="px-3 py-3 font-medium">Slot</th><th className="px-3 py-3 font-medium">Venue</th><th className="px-5 py-3 font-medium">Faculty</th></tr></thead>
        <tbody>
          {rows.map((t, i) => {
            const c = dataset.courses.find((x) => x.id === t.courseId);
            return (
              <tr key={i} className="border-b border-slate-50 last:border-0 dark:border-slate-800/60">
                <td className="px-5 py-2.5">{WEEKDAY_LABEL[t.day]}</td>
                <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">{t.startTime}–{t.endTime}</td>
                <td className="px-3 py-2.5"><p className="font-medium">{c?.title}</p><p className="text-xs muted">{c?.code}</p></td>
                <td className="px-3 py-2.5">{t.slot ?? '—'}</td>
                <td className="px-3 py-2.5">{t.venue ?? '—'}</td>
                <td className="px-5 py-2.5">{c?.faculty ?? '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function TimetablePage() {
  const now = useNow();
  const has = useData((s) => s.dataset.timetable.length > 0);
  const [view, setView] = useState<'today' | 'week' | 'full'>('today');
  const [day, setDay] = useState<Weekday>(weekdayOf(now));
  const monday = addDays(now, -((now.getDay() + 6) % 7));
  return (
    <>
      <PageHeader title="Timetable" description="Your last synced timetable is available offline." actions={<Segmented label="Timetable view" value={view} onChange={setView} options={[{ value: 'today', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'full', label: 'Full' }]} />} />
      {!has ? (
        <Card><EmptyState icon={Clock} title="Timetable not available">Your timetable has not been synced. We never guess room numbers or class times.</EmptyState></Card>
      ) : view === 'today' ? (
        <div className="max-w-2xl">
          <div className="mb-4 flex gap-1 overflow-x-auto" role="tablist" aria-label="Day">
            {WEEKDAYS.filter((d) => d !== 'SUN').map((d) => (
              <button key={d} role="tab" aria-selected={day === d} onClick={() => setDay(d)} className={clsx('rounded-lg px-3 py-1.5 text-sm font-medium', day === d ? 'bg-accent-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800')}>
                {d.charAt(0) + d.slice(1).toLowerCase()}
                {weekdayOf(now) === d && <span className="sr-only"> (today)</span>}
              </button>
            ))}
          </div>
          <DayView date={addDays(monday, WEEKDAYS.indexOf(day))} now={now} />
        </div>
      ) : view === 'week' ? (
        <WeekView now={now} />
      ) : (
        <FullView />
      )}
      {has && <div className="mt-6 max-w-2xl"><ChangesCard only="timetable" /></div>}
    </>
  );
}
