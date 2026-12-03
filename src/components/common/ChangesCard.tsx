import { History } from 'lucide-react';
import { useData } from '@/stores/dataStore';
import { hasChanges } from '@/services/sync/changes';
import { relativeTime, WEEKDAY_LABEL } from '@/utils/date';
import type { Weekday } from '@/types/models';
import { Badge, Card, CardHeader } from './ui';

/** What changed in the most recent sync that changed anything. */
export function ChangesCard({ only }: { only?: 'attendance' | 'timetable' }) {
  const changes = useData((s) => s.lastChanges);
  const courses = useData((s) => s.dataset.courses);
  const name = (id: string) => courses.find((c) => c.id === id)?.title ?? id;
  const showAtt = !only || only === 'attendance';
  const showTt = !only || only === 'timetable';
  const empty = !hasChanges(changes) || (only === 'attendance' && !changes!.attendance.length) || (only === 'timetable' && !changes!.timetable.length);
  return (
    <Card>
      <CardHeader icon={History} title="Changes since previous sync" subtitle={changes && !empty ? `Detected ${relativeTime(changes.at)}` : undefined} />
      {empty ? (
        <p className="text-sm muted">No changes detected yet. Changes appear after two syncs from the same source.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {showAtt &&
            changes!.attendance.map((a) => (
              <li key={a.courseId} className="flex items-center justify-between gap-2">
                <span className="truncate">{name(a.courseId)}</span>
                <span className="flex shrink-0 gap-1">
                  {a.newlyAttended > 0 && <Badge tone="green">+{a.newlyAttended} attended</Badge>}
                  {a.newlyMissed > 0 && <Badge tone="red">+{a.newlyMissed} missed</Badge>}
                  {a.newlyAttended === 0 && a.newlyMissed === 0 && <Badge>corrected</Badge>}
                </span>
              </li>
            ))}
          {showTt &&
            changes!.timetable.map((t, i) => (
              <li key={`tt${i}`} className="flex items-center justify-between gap-2">
                <span className="truncate">{name(t.courseId)} · {WEEKDAY_LABEL[t.day as Weekday] ?? t.day}</span>
                <span className="flex shrink-0 items-center gap-2 text-xs muted">{t.detail}<Badge tone={t.kind === 'removed' ? 'red' : t.kind === 'added' ? 'green' : 'amber'}>{t.kind}</Badge></span>
              </li>
            ))}
          {!only &&
            changes!.marks.map((m) => (
              <li key={m.assessmentId} className="flex items-center justify-between gap-2">
                <span className="truncate">{m.name} · {name(m.courseId)}</span>
                <Badge tone="blue">{m.previous === null ? 'New' : `was ${m.previous}`}: {m.obtained}/{m.maxMarks}</Badge>
              </li>
            ))}
          {!only &&
            changes!.exams.map((e) => (
              <li key={e.examId} className="flex items-center justify-between gap-2">
                <span className="truncate">{e.examType} · {name(e.courseId)}</span>
                <span className="text-xs muted">{e.detail}</span>
              </li>
            ))}
        </ul>
      )}
    </Card>
  );
}
