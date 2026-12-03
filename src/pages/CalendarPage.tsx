import clsx from 'clsx';
import { CalendarDays, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Card, CardHeader, EmptyState, PageHeader, Segmented, type Tone } from '@/components/common/ui';
import { ReminderForm } from '@/components/common/ReminderForm';
import { useNow } from '@/hooks/useNow';
import { useData } from '@/stores/dataStore';
import type { CalendarCategory } from '@/types/models';
import { addDays, formatDate, relativeDays, toISODate } from '@/utils/date';

const CAT: Record<CalendarCategory, { label: string; tone: Tone; dot: string }> = {
  instructional: { label: 'Instruction', tone: 'blue', dot: 'bg-blue-500' },
  holiday: { label: 'Holiday', tone: 'green', dot: 'bg-emerald-500' },
  cat: { label: 'CAT', tone: 'red', dot: 'bg-red-500' },
  fat: { label: 'FAT', tone: 'red', dot: 'bg-rose-600' },
  'exam-other': { label: 'Exam', tone: 'orange', dot: 'bg-orange-500' },
  registration: { label: 'Registration', tone: 'purple', dot: 'bg-violet-500' },
  'add-drop': { label: 'Add/drop', tone: 'purple', dot: 'bg-violet-400' },
  withdrawal: { label: 'Withdrawal', tone: 'amber', dot: 'bg-amber-500' },
  event: { label: 'Event', tone: 'neutral', dot: 'bg-slate-500' },
  deadline: { label: 'Deadline', tone: 'amber', dot: 'bg-amber-600' },
};

interface DayItem {
  id: string;
  title: string;
  dot: string;
  personal: boolean;
}

export function CalendarPage() {
  const now = useNow(60_000);
  const events = useData((s) => s.dataset.calendar);
  const reminders = useData((s) => s.reminders);
  const toggle = useData((s) => s.toggleReminder);
  const remove = useData((s) => s.deleteReminder);
  const [view, setView] = useState<'month' | 'week' | 'agenda'>('month');
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  const [hidden, setHidden] = useState<Set<CalendarCategory>>(new Set());
  const [showPersonal, setShowPersonal] = useState(true);
  const [selected, setSelected] = useState<string>(toISODate(now));

  const visible = useMemo(() => events.filter((e) => !hidden.has(e.category)), [events, hidden]);
  const itemsOn = (iso: string): DayItem[] => [
    ...visible.filter((e) => e.startDate <= iso && e.endDate >= iso).map((e) => ({ id: e.id, title: e.title, dot: CAT[e.category].dot, personal: false })),
    ...(showPersonal ? reminders.filter((r) => r.date === iso).map((r) => ({ id: r.id, title: r.title, dot: 'bg-slate-900 dark:bg-white', personal: true })) : []),
  ];

  const step = (dir: number) => setCursor((c) => (view === 'month' ? new Date(c.getFullYear(), c.getMonth() + dir, 1) : addDays(c, dir * 7)));
  const today = toISODate(now);

  let grid: Date[] = [];
  if (view === 'month') {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = addDays(first, -((first.getDay() + 6) % 7));
    grid = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  } else if (view === 'week') {
    const start = addDays(cursor, -((cursor.getDay() + 6) % 7));
    grid = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }

  const agenda = useMemo(() => {
    const list = [
      ...visible.filter((e) => e.endDate >= today).map((e) => ({ date: e.startDate < today ? today : e.startDate, end: e.endDate, title: e.title, cat: e.category as CalendarCategory | null, id: e.id, meta: e.meta })),
      ...(showPersonal ? reminders.filter((r) => r.date >= today).map((r) => ({ date: r.date, end: r.date, title: r.title, cat: null, id: r.id, meta: null })) : []),
    ];
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [visible, reminders, showPersonal, today]);

  const selectedEvents = events.filter((e) => e.startDate <= selected && e.endDate >= selected);
  const selectedReminders = reminders.filter((r) => r.date === selected);

  return (
    <>
      <PageHeader title="Academic Calendar" description="Official dates keep their source and last-verified time. Your reminders never change them." actions={<Segmented label="Calendar view" value={view} onChange={setView} options={[{ value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }, { value: 'agenda', label: 'Agenda' }]} />} />

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter categories">
        {(Object.keys(CAT) as CalendarCategory[]).filter((c) => events.some((e) => e.category === c)).map((c) => (
          <button key={c} aria-pressed={!hidden.has(c)} onClick={() => setHidden((h) => { const n = new Set(h); if (n.has(c)) n.delete(c); else n.add(c); return n; })} className={clsx('flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1', hidden.has(c) ? 'text-slate-400 ring-slate-200 dark:ring-slate-700' : 'bg-white ring-slate-300 dark:bg-slate-800 dark:ring-slate-600')}>
            <span className={clsx('size-2 rounded-full', CAT[c].dot)} />{CAT[c].label}
          </button>
        ))}
        <button aria-pressed={showPersonal} onClick={() => setShowPersonal((v) => !v)} className={clsx('flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1', showPersonal ? 'bg-white ring-slate-300 dark:bg-slate-800 dark:ring-slate-600' : 'text-slate-400 ring-slate-200')}>
          <span className="size-2 rounded-full bg-slate-900 dark:bg-white" />Personal
        </button>
      </div>

      {!events.length && (
        <Card className="mb-4"><EmptyState icon={CalendarDays} title="Academic calendar not available">The official calendar has not been synced. We do not invent dates. Calendar import (official PDF or .ics) is planned.</EmptyState></Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {view === 'agenda' ? (
            <Card>
              {!agenda.length ? <EmptyState icon={CalendarDays} title="Nothing upcoming" /> : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {agenda.map((a) => (
                    <li key={a.id} className="flex items-start gap-4 py-3">
                      <div className="w-14 shrink-0 text-center"><p className="text-[11px] uppercase muted">{formatDate(a.date, { month: 'short' })}</p><p className="text-lg font-semibold leading-none">{formatDate(a.date, { day: 'numeric' })}</p></div>
                      <div className="min-w-0 flex-1"><p className="font-medium">{a.title}</p><p className="text-xs muted">{relativeDays(a.date, now)}{a.end !== a.date ? ` · until ${formatDate(a.end)}` : ''}</p></div>
                      {a.cat ? <Badge tone={CAT[a.cat].tone}>{CAT[a.cat].label}</Badge> : <Badge>Personal</Badge>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : (
            <Card className="p-3 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <button className="btn-ghost px-2" onClick={() => step(-1)} aria-label="Previous"><ChevronLeft className="size-4" /></button>
                <div className="flex items-center gap-2">
                  <p className="font-medium">{view === 'month' ? formatDate(cursor, { month: 'long', year: 'numeric' }) : `Week of ${formatDate(grid[0]!)}`}</p>
                  <button className="btn-ghost px-2 py-1 text-xs" onClick={() => { setCursor(now); setSelected(today); }}>Today</button>
                </div>
                <button className="btn-ghost px-2" onClick={() => step(1)} aria-label="Next"><ChevronRight className="size-4" /></button>
              </div>
              <div className="grid grid-cols-7 gap-px text-center text-[11px] font-medium muted" aria-hidden>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="py-1">{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {grid.map((d) => {
                  const iso = toISODate(d);
                  const items = itemsOn(iso);
                  const out = view === 'month' && d.getMonth() !== cursor.getMonth();
                  return (
                    <button key={iso} onClick={() => setSelected(iso)} aria-label={`${formatDate(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${items.length} item(s)`} aria-pressed={selected === iso}
                      className={clsx('flex flex-col items-stretch rounded-lg p-1 text-left ring-1 ring-transparent transition', view === 'month' ? 'min-h-16 sm:min-h-20' : 'min-h-40', out && 'opacity-40', selected === iso ? 'ring-accent-600' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60')}>
                      <span className={clsx('mb-0.5 grid size-6 place-items-center self-start rounded-full text-xs', iso === today && 'bg-accent-600 font-semibold text-white')}>{d.getDate()}</span>
                      <span className="flex flex-col gap-0.5">
                        {items.slice(0, view === 'month' ? 2 : 6).map((it) => (
                          <span key={it.id} className="flex items-center gap-1 truncate text-[10px] leading-tight sm:text-[11px]"><span className={clsx('size-1.5 shrink-0 rounded-full', it.dot)} /><span className="hidden truncate sm:inline">{it.title}</span></span>
                        ))}
                        {items.length > (view === 'month' ? 2 : 6) && <span className="text-[10px] muted">+{items.length - 2}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader icon={CalendarDays} title={formatDate(selected, { weekday: 'long', day: 'numeric', month: 'long' })} subtitle={relativeDays(selected, now)} />
            {!selectedEvents.length && !selectedReminders.length && <p className="text-sm muted">Nothing on this day.</p>}
            <ul className="space-y-3">
              {selectedEvents.map((e) => (
                <li key={e.id}>
                  <div className="flex items-start justify-between gap-2"><p className="text-sm font-medium">{e.title}</p><Badge tone={CAT[e.category].tone}>{CAT[e.category].label}</Badge></div>
                  {e.startDate !== e.endDate && <p className="text-xs muted">{formatDate(e.startDate)} – {formatDate(e.endDate)}</p>}
                  <p className="text-[11px] muted">Source: {e.meta.sourcePortal === 'mock' ? 'Sample data' : e.meta.sourcePortal === 'vtopcc' ? 'VTOPCC' : 'Imported file'} · verified {e.meta.verifiedAt ? formatDate(e.meta.verifiedAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never'}</p>
                </li>
              ))}
              {selectedReminders.map((r) => (
                <li key={r.id} className="flex items-center gap-2">
                  <input type="checkbox" checked={r.done} onChange={() => toggle(r.id)} aria-label={`Mark ${r.title} done`} className="size-4 accent-accent-600" />
                  <span className={clsx('flex-1 text-sm', r.done && 'line-through muted')}>{r.title}{r.time ? ` · ${r.time}` : ''}</span>
                  <button className="btn-ghost p-1" onClick={() => remove(r.id)} aria-label={`Delete ${r.title}`}><Trash2 className="size-4" /></button>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Personal reminder" />
            <ReminderForm key={selected} defaultDate={selected} />
          </Card>
        </div>
      </div>
    </>
  );
}
