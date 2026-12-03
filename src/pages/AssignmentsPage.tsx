import clsx from 'clsx';
import { ClipboardList, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Card, CardHeader, EmptyState, PageHeader, Segmented, type Tone } from '@/components/common/ui';
import { ReminderForm } from '@/components/common/ReminderForm';
import { useNow } from '@/hooks/useNow';
import { assignmentUrgency, type Urgency } from '@/services/insights';
import { useData } from '@/stores/dataStore';
import { formatDate, relativeDays, toISODate } from '@/utils/date';

const URG: Record<Urgency, { label: string; tone: Tone }> = {
  overdue: { label: 'Overdue', tone: 'red' },
  'due-soon': { label: 'Due soon', tone: 'amber' },
  upcoming: { label: 'Upcoming', tone: 'blue' },
  completed: { label: 'Submitted', tone: 'green' },
};

export function AssignmentsPage() {
  const now = useNow();
  const { assignments, courses } = useData((s) => s.dataset);
  const reminders = useData((s) => s.reminders);
  const toggle = useData((s) => s.toggleReminder);
  const remove = useData((s) => s.deleteReminder);
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const list = useMemo(
    () =>
      assignments
        .map((a) => ({ a, u: assignmentUrgency(a, now) }))
        .filter((x) => filter === 'all' || x.u !== 'completed')
        .sort((x, y) => x.a.dueDate.localeCompare(y.a.dueDate)),
    [assignments, now, filter],
  );
  const course = (id: string) => courses.find((c) => c.id === id);
  return (
    <>
      <PageHeader title="Assignments & Deadlines" description="An assignment is shown as submitted only when the source confirms it." actions={<Segmented label="Filter" value={filter} onChange={setFilter} options={[{ value: 'open', label: 'Open' }, { value: 'all', label: 'All' }]} />} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {!assignments.length ? <Card><EmptyState icon={ClipboardList} title="Assignments not available">No assignment data has been synced.</EmptyState></Card> : !list.length ? <Card><EmptyState icon={ClipboardList} title="Nothing open. Nice." /></Card> : (
            <ol className="relative space-y-3 border-l border-slate-200 pl-5 dark:border-slate-800">
              {list.map(({ a, u }) => (
                <li key={a.id} className="relative">
                  <span className={clsx('absolute top-5 -left-[26px] size-3 rounded-full ring-4 ring-slate-50 dark:ring-slate-950', { overdue: 'bg-red-500', 'due-soon': 'bg-amber-500', upcoming: 'bg-accent-600', completed: 'bg-emerald-500' }[u])} aria-hidden />
                  <div className="card p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0"><p className="font-medium">{a.title}</p><p className="text-xs muted">{course(a.courseId)?.title} · {course(a.courseId)?.code}</p></div>
                      <Badge tone={URG[u].tone}>{URG[u].label}</Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs muted">
                      <span>Due {formatDate(a.dueDate, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} ({relativeDays(toISODate(new Date(a.dueDate)), now)})</span>
                      {a.maxMarks !== null && <span>Max {a.maxMarks}</span>}
                      {a.obtained !== null && <span>Scored {a.obtained}</span>}
                      {a.status === 'unknown' && <span>Submission status not reported by source</span>}
                      {a.submittedAt && <span>Submitted {formatDate(a.submittedAt)}</span>}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
        <Card>
          <CardHeader title="Personal tasks" subtitle="Stored only on this device" />
          <ReminderForm />
          <ul className="mt-4 space-y-2">
            {[...reminders].sort((a, b) => a.date.localeCompare(b.date)).map((r) => (
              <li key={r.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-accent-600" checked={r.done} onChange={() => toggle(r.id)} aria-label={`Mark ${r.title} done`} />
                <span className={clsx('flex-1', r.done && 'line-through muted')}>{r.title}<span className="block text-xs muted">{formatDate(r.date)}{r.time ? ` · ${r.time}` : ''}</span></span>
                <button className="btn-ghost p-1" onClick={() => remove(r.id)} aria-label={`Delete ${r.title}`}><Trash2 className="size-4" /></button>
              </li>
            ))}
            {!reminders.length && <li className="text-sm muted">No personal tasks yet.</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
