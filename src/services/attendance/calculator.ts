/**
 * Attendance mathematics.
 *
 *   A = sessions attended, T = total recorded sessions, R = target as a decimal.
 *   percentage      = A / T × 100
 *   maxMisses       = floor(A / R − T)                 (only when A/T ≥ R; clamped ≥ 0)
 *   sessionsToReach = ceil((R × T − A) / (1 − R))      (only when A/T < R)
 *
 * These are estimates from the latest synced counts. They assume every future
 * session is counted the same way as past ones; they are not eligibility guarantees.
 * Portal rounding rules (if any) are NOT applied here: we compare the exact ratio.
 */

/** Tolerance for floating point: e.g. 36 / 0.75 should be exactly 48. */
const EPS = 1e-9;

export type AttendanceStanding = 'safe' | 'attention' | 'critical' | 'below-target' | 'no-data' | 'invalid';

export interface AttendanceInput {
  attended: number;
  total: number;
  /** Target as a decimal, e.g. 0.75. */
  target: number;
  /** Sessions held back from the theoretical allowance for the conservative figure. */
  safetyBuffer?: number;
}

export interface AttendanceResult {
  standing: AttendanceStanding;
  /** Exact percentage, or null when it cannot be computed. */
  percentage: number | null;
  /** Theoretical maximum consecutive misses while staying ≥ target. */
  maxMisses: number;
  /** maxMisses minus the safety buffer, clamped at zero. */
  conservativeMisses: number;
  /** Consecutive sessions to attend to reach target. 0 when already at/above. null if unreachable (target 100% with an absence). */
  sessionsToRecover: number | null;
  error: string | null;
}

export function isValidTarget(target: number): boolean {
  return Number.isFinite(target) && target > 0 && target <= 1;
}

export function validateInput({ attended, total, target, safetyBuffer = 0 }: AttendanceInput): string | null {
  if (![attended, total, target, safetyBuffer].every(Number.isFinite)) return 'Attendance values must be numbers.';
  if (!Number.isInteger(attended) || !Number.isInteger(total)) return 'Session counts must be whole numbers.';
  if (attended < 0 || total < 0) return 'Session counts cannot be negative.';
  if (attended > total) return 'Attended sessions cannot exceed total sessions.';
  if (!isValidTarget(target)) return 'Target must be between 0% and 100%.';
  if (!Number.isInteger(safetyBuffer) || safetyBuffer < 0) return 'Safety buffer must be a non-negative whole number.';
  return null;
}

export function attendancePercentage(attended: number, total: number): number | null {
  if (!Number.isFinite(attended) || !Number.isFinite(total) || total <= 0 || attended < 0 || attended > total) return null;
  return (attended / total) * 100;
}

export function maxMisses(attended: number, total: number, target: number): number {
  if (total <= 0 || !isValidTarget(target)) return 0;
  if (attended / total + EPS < target) return 0;
  return Math.max(0, Math.floor(attended / target - total + EPS));
}

export function sessionsToRecover(attended: number, total: number, target: number): number | null {
  if (!isValidTarget(target)) return null;
  if (total > 0 && attended / total + EPS >= target) return 0;
  if (total === 0) return 0;
  if (target >= 1) return null; // can never get back to 100% once a session is missed
  return Math.max(0, Math.ceil((target * total - attended) / (1 - target) - EPS));
}

/** Percentage points above target at which a course stops being flagged for attention. */
export const ATTENTION_MARGIN_PCT = 5;

export function calculateAttendance(input: AttendanceInput): AttendanceResult {
  const error = validateInput(input);
  const base: AttendanceResult = {
    standing: 'invalid',
    percentage: null,
    maxMisses: 0,
    conservativeMisses: 0,
    sessionsToRecover: null,
    error,
  };
  if (error) return base;

  const { attended, total, target, safetyBuffer = 0 } = input;
  if (total === 0) return { ...base, standing: 'no-data', error: null, sessionsToRecover: 0 };

  const percentage = (attended / total) * 100;
  const misses = maxMisses(attended, total, target);
  const recover = sessionsToRecover(attended, total, target);
  const belowTarget = attended / total + EPS < target;

  let standing: AttendanceStanding;
  if (belowTarget) standing = 'below-target';
  else if (misses === 0) standing = 'critical';
  else if (misses <= Math.max(2, safetyBuffer) || percentage < target * 100 + ATTENTION_MARGIN_PCT) standing = 'attention';
  else standing = 'safe';

  return {
    standing,
    percentage,
    maxMisses: misses,
    conservativeMisses: Math.max(0, misses - safetyBuffer),
    sessionsToRecover: recover,
    error: null,
  };
}

export interface OverallAttendance {
  /** Σattended / Σtotal: every session counts equally. */
  weightedPercentage: number | null;
  /** Mean of per-course percentages: each course counts equally. Shown separately, never mixed. */
  simpleAverage: number | null;
  attended: number;
  total: number;
  courseCount: number;
  coursesWithData: number;
}

export function overallAttendance(rows: { attended: number; total: number }[]): OverallAttendance {
  const valid = rows.filter((r) => validateInput({ ...r, target: 0.75 }) === null && r.total > 0);
  const attended = valid.reduce((s, r) => s + r.attended, 0);
  const total = valid.reduce((s, r) => s + r.total, 0);
  return {
    weightedPercentage: total > 0 ? (attended / total) * 100 : null,
    simpleAverage: valid.length ? valid.reduce((s, r) => s + (r.attended / r.total) * 100, 0) / valid.length : null,
    attended,
    total,
    courseCount: rows.length,
    coursesWithData: valid.length,
  };
}

/** Human-readable insight line for a course. */
export function attendanceInsight(r: AttendanceResult, targetPct: number): string {
  switch (r.standing) {
    case 'invalid':
      return r.error ?? 'Attendance data for this course looks invalid.';
    case 'no-data':
      return 'No attendance has been recorded yet.';
    case 'below-target':
      return r.sessionsToRecover === null
        ? `A ${targetPct}% target can no longer be reached.`
        : `Attend the next ${r.sessionsToRecover} session${r.sessionsToRecover === 1 ? '' : 's'} in a row to reach ${targetPct}%.`;
    case 'critical':
      return `You are right at ${targetPct}%. Avoid missing any further classes.`;
    case 'attention':
      return `You can miss up to ${r.maxMisses} more session${r.maxMisses === 1 ? '' : 's'}, but you are close to the ${targetPct}% threshold.`;
    case 'safe':
      return `You can miss up to ${r.maxMisses} more session${r.maxMisses === 1 ? '' : 's'} and stay at or above ${targetPct}%.`;
  }
}
