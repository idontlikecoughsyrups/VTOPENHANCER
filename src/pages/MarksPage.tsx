import { Calculator, GraduationCap, Info, TrendingDown, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Card, CardHeader, EmptyState, Notice, PageHeader, ProgressBar, Segmented } from '@/components/common/ui';
import { DEFAULT_GRADE_POINTS, computeGpa, type GradeEntry } from '@/services/gpa/gpa';
import { useData } from '@/stores/dataStore';
import type { Assessment, Course } from '@/types/models';
import { formatDate } from '@/utils/date';

function CourseMarks({ course, items }: { course: Course; items: Assessment[] }) {
  const published = items.filter((a) => a.obtained !== null);
  const allWeighted = published.length > 0 && published.every((a) => a.weightedObtained !== null && a.weightage !== null);
  const weighted = allWeighted ? published.reduce((s, a) => s + a.weightedObtained!, 0) : null;
  const weightOf = allWeighted ? published.reduce((s, a) => s + a.weightage!, 0) : null;
  return (
    <Card>
      <CardHeader icon={GraduationCap} title={course.title} subtitle={`${course.code} · ${course.credits ?? '?'} credits`} action={weighted !== null ? <Badge tone="blue">{weighted.toFixed(1)} / {weightOf} weighted</Badge> : undefined} />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs muted"><tr><th className="pb-2 font-medium">Assessment</th><th className="pb-2 font-medium">Marks</th><th className="w-32 pb-2 font-medium">%</th><th className="pb-2 font-medium">Weight</th><th className="pb-2 font-medium">Date</th></tr></thead>
          <tbody>
            {items.map((a) => {
              const p = a.obtained === null ? null : (a.obtained / a.maxMarks) * 100;
              return (
                <tr key={a.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-2 pr-3">{a.name}</td>
                  <td className="py-2 pr-3 font-mono whitespace-nowrap">{a.obtained ?? '—'} / {a.maxMarks}</td>
                  <td className="py-2 pr-3">{p === null ? <span className="text-xs muted">Not published</span> : <div className="flex items-center gap-2"><span className="w-10 text-xs">{p.toFixed(0)}%</span><ProgressBar value={p} tone={p >= 75 ? 'green' : p >= 50 ? 'blue' : 'amber'} label={`${a.name} percentage`} /></div>}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{a.weightage !== null ? `${a.weightedObtained ?? '—'} / ${a.weightage}` : <span className="text-xs muted">Not given</span>}</td>
                  <td className="py-2 text-xs whitespace-nowrap muted">{a.date ? formatDate(a.date) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {weighted === null && published.length > 0 && <p className="mt-2 text-[11px] muted">Weighted total not shown: the source did not publish weightage for every component.</p>}
    </Card>
  );
}

function Analytics() {
  const { assessments, courses } = useData((s) => s.dataset);
  const stats = useMemo(() => {
    const pub = assessments.filter((a) => a.obtained !== null).map((a) => ({ a, p: (a.obtained! / a.maxMarks) * 100 }));
    if (!pub.length) return null;
    const sorted = [...pub].sort((x, y) => y.p - x.p);
    const bands = [0, 0, 0, 0];
    pub.forEach(({ p }) => bands[p >= 90 ? 0 : p >= 75 ? 1 : p >= 50 ? 2 : 3]!++);
    const byCourse = courses.map((c) => {
      const mine = pub.filter((x) => x.a.courseId === c.id);
      return { c, avg: mine.length ? mine.reduce((s, x) => s + x.p, 0) / mine.length : null };
    });
    return { best: sorted[0]!, worst: sorted[sorted.length - 1]!, bands, byCourse, count: pub.length };
  }, [assessments, courses]);
  if (!stats) return null;
  const name = (id: string) => courses.find((c) => c.id === id)?.code ?? id;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader title="Highest and lowest" />
        <p className="flex items-center gap-2 text-sm"><TrendingUp className="size-4 text-emerald-600" aria-hidden />{stats.best.a.name} · {name(stats.best.a.courseId)} <span className="ml-auto font-semibold">{stats.best.p.toFixed(0)}%</span></p>
        <p className="mt-2 flex items-center gap-2 text-sm"><TrendingDown className="size-4 text-amber-600" aria-hidden />{stats.worst.a.name} · {name(stats.worst.a.courseId)} <span className="ml-auto font-semibold">{stats.worst.p.toFixed(0)}%</span></p>
      </Card>
      <Card>
        <CardHeader title="Score distribution" subtitle={`${stats.count} published assessments`} />
        {(['90–100%', '75–89%', '50–74%', 'Below 50%'] as const).map((l, i) => (
          <div key={l} className="mb-1.5 flex items-center gap-2 text-xs"><span className="w-20 muted">{l}</span><ProgressBar value={(stats.bands[i]! / stats.count) * 100} tone={(['green', 'blue', 'amber', 'red'] as const)[i]} label={l} /><span className="w-5 text-right">{stats.bands[i]}</span></div>
        ))}
      </Card>
      <Card>
        <CardHeader title="Average by course" subtitle="Unweighted % of published marks" />
        {stats.byCourse.filter((x) => x.avg !== null).map(({ c, avg }) => (
          <div key={c.id} className="mb-1.5 flex items-center gap-2 text-xs"><span className="w-24 truncate muted">{c.code}</span><ProgressBar value={avg} label={`${c.code} average`} /><span className="w-9 text-right">{avg!.toFixed(0)}%</span></div>
        ))}
      </Card>
    </div>
  );
}

function GpaCalculator() {
  const { grades, courses, semesters, profile } = useData((s) => s.dataset);
  const current = courses.filter((c) => c.semesterId === profile?.currentSemesterId && c.credits);
  const [whatIf, setWhatIf] = useState<Record<string, string>>({});
  const bySem = useMemo(() => {
    const ids = [...new Set(grades.map((g) => g.semesterId))];
    return ids.map((id) => ({ id, name: semesters.find((s) => s.id === id)?.name ?? id, res: computeGpa(grades.filter((g) => g.semesterId === id).map((g) => ({ courseCode: g.courseCode, credits: g.credits, grade: g.grade, origin: 'actual' }))) }));
  }, [grades, semesters]);
  const actual: GradeEntry[] = grades.map((g) => ({ courseCode: g.courseCode, credits: g.credits, grade: g.grade, origin: 'actual' }));
  const hypo: GradeEntry[] = current.filter((c) => whatIf[c.id]).map((c) => ({ courseCode: c.code, credits: c.credits!, grade: whatIf[c.id]!, origin: 'predicted' }));
  const cgpa = computeGpa(actual);
  const projected = computeGpa([...actual, ...hypo]);
  const semProjected = computeGpa(hypo);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader icon={GraduationCap} title="GPA by semester" subtitle="From synced grades" />
        {!grades.length ? <EmptyState icon={GraduationCap} title="Grades not available">No graded semesters have been synced.</EmptyState> : (
          <>
            <ul className="space-y-2 text-sm">
              {bySem.map((s) => <li key={s.id} className="flex justify-between"><span>{s.name}</span><span className="font-semibold">{s.res.gpa?.toFixed(2) ?? '—'} <span className="text-xs font-normal muted">({s.res.totalCredits} cr)</span></span></li>)}
            </ul>
            <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
              <span className="text-sm muted">CGPA (calculated)</span>
              <span className="text-2xl font-semibold">{cgpa.gpa?.toFixed(2) ?? '—'}</span>
            </div>
            {cgpa.excludedCredits > 0 && <p className="mt-1 text-[11px] muted">{cgpa.excludedCredits} credits with non-letter grades excluded.</p>}
          </>
        )}
        <Notice tone="neutral" icon={Info} className="mt-4 text-xs">
          Uses an assumed scale ({Object.entries(DEFAULT_GRADE_POINTS).map(([g, p]) => `${g}=${p}`).join(', ')}). Verify against your batch's regulations. The portal's official CGPA always wins.
        </Notice>
      </Card>
      <Card>
        <CardHeader icon={Calculator} title="What-if calculator" subtitle="Pick expected grades for this semester" />
        {!current.length ? <p className="text-sm muted">No current-semester courses with credits.</p> : (
          <>
            <ul className="space-y-2">
              {current.map((c) => (
                <li key={c.id} className="flex items-center gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate">{c.title} <span className="text-xs muted">· {c.credits} cr</span></span>
                  <select className="input w-20" value={whatIf[c.id] ?? ''} onChange={(e) => setWhatIf((w) => ({ ...w, [c.id]: e.target.value }))} aria-label={`Expected grade for ${c.title}`}>
                    <option value="">—</option>
                    {Object.keys(DEFAULT_GRADE_POINTS).map((g) => <option key={g}>{g}</option>)}
                  </select>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div><p className="text-xs muted">Predicted semester GPA</p><p className="text-2xl font-semibold">{semProjected.gpa?.toFixed(2) ?? '—'}</p></div>
              <div><p className="text-xs muted">Projected CGPA</p><p className="text-2xl font-semibold">{hypo.length ? projected.gpa?.toFixed(2) : '—'}</p></div>
            </div>
            {hypo.length > 0 && <Badge tone="purple" className="mt-2">Includes predicted grades</Badge>}
          </>
        )}
      </Card>
    </div>
  );
}

export function MarksPage() {
  const { assessments, courses } = useData((s) => s.dataset);
  const [tab, setTab] = useState<'marks' | 'gpa'>('marks');
  return (
    <>
      <PageHeader title="Marks & Performance" description="Published marks only. We never assume weightages or passing rules." actions={<Segmented label="Section" value={tab} onChange={setTab} options={[{ value: 'marks', label: 'Marks' }, { value: 'gpa', label: 'GPA / CGPA' }]} />} />
      {tab === 'gpa' ? <GpaCalculator /> : !assessments.length ? (
        <Card><EmptyState icon={GraduationCap} title="Marks not available">Marks have not been synced from your data source.</EmptyState></Card>
      ) : (
        <div className="space-y-4">
          <Analytics />
          <div className="grid gap-4 xl:grid-cols-2">
            {courses.map((c) => {
              const items = assessments.filter((a) => a.courseId === c.id);
              return items.length ? <CourseMarks key={c.id} course={c} items={items} /> : null;
            })}
          </div>
        </div>
      )}
    </>
  );
}
