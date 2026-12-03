/**
 * GPA / CGPA calculations.
 *
 * The grade-point table below is the commonly published VIT letter-grade scale. It is an
 * ASSUMPTION until verified against the regulations that apply to the student's batch, and
 * the UI labels it that way. Grades not in the table (e.g. "P", "W") are excluded from GPA.
 */
export const DEFAULT_GRADE_POINTS: Record<string, number> = {
  S: 10,
  A: 9,
  B: 8,
  C: 7,
  D: 6,
  E: 5,
  F: 0,
  N: 0,
};

export type GradeOrigin = 'actual' | 'manual' | 'predicted';

export interface GradeEntry {
  courseCode: string;
  credits: number;
  grade: string;
  origin: GradeOrigin;
}

export interface GpaResult {
  gpa: number | null;
  totalCredits: number;
  /** Credits from courses whose grade is not in the scale (excluded). */
  excludedCredits: number;
  /** True if any manual or predicted grade contributed. */
  includesHypothetical: boolean;
}

export function computeGpa(entries: GradeEntry[], scale: Record<string, number> = DEFAULT_GRADE_POINTS): GpaResult {
  let points = 0;
  let credits = 0;
  let excluded = 0;
  let hypothetical = false;
  for (const e of entries) {
    if (!Number.isFinite(e.credits) || e.credits <= 0) continue;
    const gp = scale[e.grade.trim().toUpperCase()];
    if (gp === undefined) {
      excluded += e.credits;
      continue;
    }
    points += gp * e.credits;
    credits += e.credits;
    if (e.origin !== 'actual') hypothetical = true;
  }
  return {
    gpa: credits > 0 ? Math.round((points / credits) * 100) / 100 : null,
    totalCredits: credits,
    excludedCredits: excluded,
    includesHypothetical: hypothetical,
  };
}
