import { Armchair, CalendarRange, Clock, MapPin } from 'lucide-react';
import { useMemo } from 'react';
import { Badge, Card, EmptyState, PageHeader } from '@/components/common/ui';
import { useNow } from '@/hooks/useNow';
import { useData } from '@/stores/dataStore';
import { daysBetween, formatDate, formatTime, parseISODate, toISODate } from '@/utils/date';

function Countdown({ date, start, now }: { date: string; start: string | null; now: Date }) {
  const d = daysBetween(now, parseISODate(date));
  if (d > 1) return <Badge tone={d <= 7 ? 'amber' : 'neutral'}>In {d} days</Badge>;
  if (d === 1) return <Badge tone="orange">Tomorrow</Badge>;
  if (start) {
    const [h, m] = start.split(':').map(Number);
    const t = parseISODate(date);
    t.setHours(h!, m!);
    const mins = Math.round((t.getTime() - now.getTime()) / 60000);
    if (mins > 0) return <Badge tone="red">In {Math.floor(mins / 60)} h {mins % 60} min</Badge>;
  }
  return <Badge tone="red">Today</Badge>;
}

export function ExamsPage() {
  const now = useNow();
  const { exams, courses } = useData((s) => s.dataset);
  const today = toISODate(now);
  const upcoming = useMemo(() => exams.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? '')), [exams, today]);
  const past = exams.filter((e) => e.date < today);
  const grouped = useMemo(() => {
    const m = new Map<string, typeof upcoming>();
    for (const e of upcoming) {
      const d = parseISODate(e.date);
      const monday = new Date(d);
      monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      const k = toISODate(monday);
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return [...m.entries()];
  }, [upcoming]);
  const next = upcoming[0];
  const course = (id: string) => courses.find((c) => c.id === id);
  return (
    <>
      <PageHeader title="Examinations" description="Venues, seats and times appear only once the source publishes them." />
      {!exams.length ? (
        <Card><EmptyState icon={CalendarRange} title="Exam schedule not available">No exam schedule has been synced yet.</EmptyState></Card>
      ) : (
        <div className="space-y-6">
          {next && (
            <Card className="bg-accent-600 text-white ring-0 dark:bg-accent-700">
              <p className="text-sm text-white/80">Next exam</p>
              <p className="mt-1 text-2xl font-semibold">{next.examType}: {course(next.courseId)?.title}</p>
              <p className="mt-1 text-white/90">{formatDate(next.date, { weekday: 'long', day: 'numeric', month: 'long' })}{next.startTime ? ` · ${formatTime(next.startTime)}` : ''}{next.venue ? ` · ${next.venue}` : ''}</p>
              <p className="mt-3 text-3xl font-semibold">{daysBetween(now, parseISODate(next.date))} <span className="text-base font-normal text-white/80">days to go</span></p>
            </Card>
          )}
          {grouped.map(([week, list]) => (
            <section key={week}>
              <h2 className="mb-2 text-sm font-semibold muted">Week of {formatDate(week, { day: 'numeric', month: 'long' })}</h2>
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {list.map((e) => {
                  const c = course(e.courseId);
                  return (
                    <li key={e.id} className="card p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div><Badge tone="red">{e.examType}</Badge><p className="mt-2 font-medium">{c?.title ?? e.courseId}</p><p className="text-xs muted">{c?.code}</p></div>
                        <Countdown date={e.date} start={e.startTime} now={now} />
                      </div>
                      <dl className="mt-3 space-y-1 text-sm">
                        <div className="flex items-center gap-2"><CalendarRange className="size-4 text-slate-400" aria-hidden /><dt className="sr-only">Date</dt><dd>{formatDate(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}</dd></div>
                        <div className="flex items-center gap-2"><Clock className="size-4 text-slate-400" aria-hidden /><dt className="sr-only">Time</dt><dd>{e.startTime && e.endTime ? `${formatTime(e.startTime)} – ${formatTime(e.endTime)}` : <span className="muted">Time not published</span>}</dd></div>
                        <div className="flex items-center gap-2"><MapPin className="size-4 text-slate-400" aria-hidden /><dt className="sr-only">Venue</dt><dd>{e.venue ?? <span className="muted">Venue not published</span>}</dd></div>
                        <div className="flex items-center gap-2"><Armchair className="size-4 text-slate-400" aria-hidden /><dt className="sr-only">Seat</dt><dd>{e.seat ?? <span className="muted">Seat not published</span>}</dd></div>
                      </dl>
                      {e.instructions && <p className="mt-3 rounded-lg bg-slate-50 p-2 text-xs dark:bg-slate-800/60">{e.instructions}</p>}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {past.length > 0 && <p className="text-xs muted">{past.length} past exam(s) hidden.</p>}
        </div>
      )}
    </>
  );
}
