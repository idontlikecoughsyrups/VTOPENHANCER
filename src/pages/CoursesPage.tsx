import { ArrowLeft, BookOpen, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge, Card, CardHeader, EmptyState, PageHeader, ProgressBar } from '@/components/common/ui';
import { StandingBadge, attendanceTone } from '@/components/common/status';
import { useAttendanceRows } from '@/hooks/useAcademic';
import { attendanceInsight } from '@/services/attendance/calculator';
import { useData } from '@/stores/dataStore';
import { useSettings } from '@/stores/settingsStore';
import type { CourseType } from '@/types/models';
import { WEEKDAY_LABEL, formatDate, formatTime } from '@/utils/date';
import { pct } from '@/utils/format';

const TYPE_LABEL: Record<CourseType, string> = { theory: 'Theory', lab: 'Lab', 'embedded-theory': 'Embedded theory', 'embedded-lab': 'Embedded lab', project: 'Project', other: 'Other' };

export function CoursesPage() {
  const { courses } = useData((s) => s.dataset);
  const { rows } = useAttendanceRows();
  const [q, setQ] = useState('');
  const [type, setType] = useState<string>('all');
  const types = [...new Set(courses.map((c) => c.type))];
  const categories = [...new Set(courses.map((c) => c.category).filter(Boolean))] as string[];
  const list = useMemo(
    () => courses.filter((c) => (type === 'all' || c.type === type || c.category === type) && `${c.code} ${c.title} ${c.faculty ?? ''}`.toLowerCase().includes(q.toLowerCase())),
    [courses, q, type],
  );
  return (
    <>
      <PageHeader title="Courses" description={`${courses.length} registered courses · ${courses.reduce((s, c) => s + (c.credits ?? 0), 0)} credits`} />
      <div className="mb-4 flex flex-wrap gap-2">
        <label className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-slate-400" aria-hidden />
          <input className="input pl-9" placeholder="Search code, title or faculty" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search courses" />
        </label>
        <select className="input w-auto" value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter by type">
          <option value="all">All types</option>
          <optgroup label="Type">{types.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</optgroup>
          {categories.length > 0 && <optgroup label="Category">{categories.map((c) => <option key={c} value={c}>{c}</option>)}</optgroup>}
        </select>
      </div>
      {!list.length ? <Card><EmptyState icon={BookOpen} title="No courses match" /></Card> : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const r = rows.find((x) => x.course.id === c.id);
            return (
              <li key={c.id}>
                <Link to={`/courses/${c.id}`} className="card block p-4 transition hover:ring-accent-500/40">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-mono text-xs muted">{c.code}</p>
                    <Badge>{TYPE_LABEL[c.type]}</Badge>
                  </div>
                  <p className="mt-1 font-medium">{c.title}</p>
                  <p className="text-sm muted">{c.faculty ?? 'Faculty not listed'}</p>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs muted">
                    <span>{c.credits ?? '?'} credits</span><span>Slot {c.slot ?? '—'}</span>{c.category && <span>{c.category}</span>}
                  </div>
                  {r && <div className="mt-3 flex items-center gap-2"><span className="w-12 text-xs">{pct(r.result.percentage, 0)}</span><ProgressBar value={r.result.percentage} tone={attendanceTone(r.result.standing)} label="Attendance" /></div>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function CourseDetailPage() {
  const { id } = useParams();
  const ds = useData((s) => s.dataset);
  const { rows } = useAttendanceRows();
  const targetPct = Math.round(useSettings((s) => s.attendanceTarget) * 100);
  const c = ds.courses.find((x) => x.id === id);
  if (!c) return <Card><EmptyState icon={BookOpen} title="Course not found" action={<Link to="/courses" className="btn-secondary">Back to courses</Link>} /></Card>;
  const r = rows.find((x) => x.course.id === c.id);
  const tt = ds.timetable.filter((t) => t.courseId === c.id);
  const marks = ds.assessments.filter((a) => a.courseId === c.id);
  const exams = ds.exams.filter((e) => e.courseId === c.id);
  const work = ds.assignments.filter((a) => a.courseId === c.id);
  return (
    <>
      <Link to="/courses" className="mb-3 inline-flex items-center gap-1 text-sm text-accent-600"><ArrowLeft className="size-4" aria-hidden /> Courses</Link>
      <PageHeader title={c.title} description={`${c.code} · ${TYPE_LABEL[c.type]} · ${c.credits ?? '?'} credits · ${c.faculty ?? 'Faculty not listed'}`} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Attendance" action={r && <StandingBadge standing={r.result.standing} />} />
          {r ? (<><p className="text-3xl font-semibold">{pct(r.result.percentage)} <span className="text-sm font-normal muted">{r.attended}/{r.total}</span></p><div className="my-2"><ProgressBar value={r.result.percentage} marker={targetPct} tone={attendanceTone(r.result.standing)} label="Attendance" /></div><p className="text-sm">{attendanceInsight(r.result, targetPct)}</p></>) : <p className="text-sm muted">Not available.</p>}
        </Card>
        <Card>
          <CardHeader title="Schedule" subtitle={`Slot ${c.slot ?? '—'} · ${c.venue ?? 'Venue not listed'}`} />
          {tt.length ? <ul className="space-y-1 text-sm">{tt.map((t, i) => <li key={i} className="flex justify-between"><span>{WEEKDAY_LABEL[t.day]}</span><span className="muted">{formatTime(t.startTime)}–{formatTime(t.endTime)} · {t.venue}</span></li>)}</ul> : <p className="text-sm muted">Not available.</p>}
        </Card>
        <Card>
          <CardHeader title="Marks" />
          {marks.length ? <ul className="space-y-1 text-sm">{marks.map((m) => <li key={m.id} className="flex justify-between"><span>{m.name}</span><span className="font-mono">{m.obtained ?? '—'} / {m.maxMarks}</span></li>)}</ul> : <p className="text-sm muted">Not available.</p>}
        </Card>
        <Card>
          <CardHeader title="Exams and deadlines" />
          <ul className="space-y-1 text-sm">
            {exams.map((e) => <li key={e.id} className="flex justify-between"><span>{e.examType}</span><span className="muted">{formatDate(e.date)}{e.venue ? ` · ${e.venue}` : ''}</span></li>)}
            {work.map((a) => <li key={a.id} className="flex justify-between gap-2"><span className="truncate">{a.title}</span><span className="shrink-0 muted">{formatDate(a.dueDate)}</span></li>)}
            {!exams.length && !work.length && <li className="muted">Nothing scheduled.</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
