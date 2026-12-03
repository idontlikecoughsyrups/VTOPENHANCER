/**
 * Synchronization engine.
 *
 * - Walks modules one at a time (concurrency 1) to stay gentle on the portal.
 * - Validates every incoming record with Zod; invalid records are dropped and counted.
 * - De-duplicates by meta.recordId (last one wins).
 * - A module that fails keeps its previously synced data. One failure never wipes the dataset.
 * - Session expiry stops the run and marks the remaining modules "reauth-required".
 */
import type { z } from 'zod';
import {
  AssessmentSchema,
  AssignmentSchema,
  AttendanceRecordSchema,
  AttendanceSummarySchema,
  CalendarEventSchema,
  CourseSchema,
  ExamSchema,
  GradeSchema,
  SemesterSchema,
  StudentProfileSchema,
  TimetableEntrySchema,
  type AcademicDataset,
  type SyncLog,
  type SyncModule,
  type SyncStatus,
} from '@/types/models';
import { MODULE_FIELD, moduleRecords } from '@/services/vtop/datasetModules';
import { SYNC_ORDER, type ModuleResult, type VtopConnector } from '@/services/vtop/types';

const MODULE_SCHEMA: Record<SyncModule, z.ZodType> = {
  profile: StudentProfileSchema,
  semesters: SemesterSchema,
  courses: CourseSchema,
  attendance: AttendanceSummarySchema,
  attendanceHistory: AttendanceRecordSchema,
  timetable: TimetableEntrySchema,
  calendar: CalendarEventSchema,
  marks: AssessmentSchema,
  grades: GradeSchema,
  exams: ExamSchema,
  assignments: AssignmentSchema,
};

export interface ModuleOutcome {
  status: SyncStatus;
  records: number;
  invalid: number;
  changed: number;
  error: string | null;
}

export interface SyncResult {
  dataset: AcademicDataset;
  log: SyncLog;
  modules: Record<SyncModule, ModuleOutcome>;
  overall: 'synced' | 'partial' | 'failed' | 'reauth-required' | 'unavailable';
}

export interface SyncOptions {
  modules?: SyncModule[];
  semesterId?: string | null;
  onProgress?: (module: SyncModule, outcome: ModuleOutcome) => void;
  /** Retries for retryable errors, with exponential backoff. */
  retries?: number;
  backoffMs?: number;
  /** Pause between module requests (ms), to avoid hammering the portal. */
  spacingMs?: number;
  now?: () => Date;
}

const sleep = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

function recordKey(r: unknown): string {
  const meta = (r as { meta?: { recordId?: string } }).meta;
  return meta?.recordId ?? JSON.stringify(r);
}

/** Stable comparison that ignores sync timestamps, so a re-sync of identical data counts 0 changes. */
function fingerprint(r: unknown): string {
  return JSON.stringify(r, (k, v) => (k === 'syncedAt' || k === 'verifiedAt' ? undefined : v));
}

export function validateRecords(module: SyncModule, raw: unknown[]): { valid: unknown[]; invalid: number } {
  const schema = MODULE_SCHEMA[module];
  const byKey = new Map<string, unknown>();
  let invalid = 0;
  for (const r of raw) {
    const p = schema.safeParse(r);
    if (p.success) byKey.set(recordKey(p.data), p.data);
    else invalid++;
  }
  return { valid: [...byKey.values()], invalid };
}

function countChanges(prev: unknown[], next: unknown[]): number {
  const before = new Map(prev.map((r) => [recordKey(r), fingerprint(r)]));
  let changed = 0;
  for (const r of next) if (before.get(recordKey(r)) !== fingerprint(r)) changed++;
  const nextKeys = new Set(next.map(recordKey));
  for (const k of before.keys()) if (!nextKeys.has(k)) changed++;
  return changed;
}

async function fetchWithRetry(c: VtopConnector, m: SyncModule, semesterId: string | null, retries: number, backoff: number): Promise<ModuleResult> {
  let attempt = 0;
  for (;;) {
    let res: ModuleResult;
    try {
      res = await c.fetchModule(m, { semesterId });
    } catch (e) {
      res = { kind: 'error', error: e instanceof Error ? e.message : String(e), retryable: true };
    }
    if (res.kind !== 'error' || !res.retryable || attempt >= retries) return res;
    await sleep(backoff * 2 ** attempt);
    attempt++;
  }
}

export async function runSync(connector: VtopConnector, previous: AcademicDataset, opts: SyncOptions = {}): Promise<SyncResult> {
  const now = opts.now ?? (() => new Date());
  const modules = opts.modules ?? SYNC_ORDER;
  const startedAt = now().toISOString();
  const dataset: AcademicDataset = structuredClone(previous);
  const outcomes = {} as Record<SyncModule, ModuleOutcome>;
  let semesterId = opts.semesterId ?? previous.profile?.currentSemesterId ?? null;
  let reauth = false;

  for (const [i, m] of modules.entries()) {
    if (reauth) {
      outcomes[m] = { status: 'reauth-required', records: moduleRecords(dataset, m).length, invalid: 0, changed: 0, error: 'Session expired.' };
      opts.onProgress?.(m, outcomes[m]);
      continue;
    }
    if (i > 0) await sleep(opts.spacingMs ?? 0);
    const res = await fetchWithRetry(connector, m, semesterId, opts.retries ?? 1, opts.backoffMs ?? 500);
    const prevRecords = moduleRecords(previous, m);
    let outcome: ModuleOutcome;

    if (res.kind === 'ok') {
      const { valid, invalid } = validateRecords(m, res.records);
      if (valid.length === 0 && res.records.length > 0) {
        outcome = { status: 'failed', records: prevRecords.length, invalid, changed: 0, error: 'Every record failed validation; kept previous data.' };
      } else {
        const field = MODULE_FIELD[m];
        if (field === 'profile') {
          dataset.profile = (valid[0] as AcademicDataset['profile']) ?? dataset.profile;
          if (dataset.profile && !opts.semesterId) semesterId = dataset.profile.currentSemesterId;
        } else {
          (dataset as unknown as Record<string, unknown[]>)[field] = valid;
        }
        outcome = { status: invalid ? 'partial' : 'synced', records: valid.length, invalid, changed: countChanges(prevRecords, valid), error: invalid ? `${invalid} invalid record(s) skipped.` : null };
      }
    } else if (res.kind === 'reauth') {
      reauth = true;
      outcome = { status: 'reauth-required', records: prevRecords.length, invalid: 0, changed: 0, error: res.reason };
    } else if (res.kind === 'unavailable') {
      outcome = { status: 'unavailable', records: prevRecords.length, invalid: 0, changed: 0, error: res.reason };
    } else {
      outcome = { status: 'failed', records: prevRecords.length, invalid: 0, changed: 0, error: res.error };
    }
    outcomes[m] = outcome;
    opts.onProgress?.(m, outcome);
  }

  const statuses = Object.values(outcomes).map((o) => o.status);
  const okCount = statuses.filter((s) => s === 'synced' || s === 'partial').length;
  const overall: SyncResult['overall'] = reauth
    ? 'reauth-required'
    : okCount === 0
      ? statuses.every((s) => s === 'unavailable')
        ? 'unavailable'
        : 'failed'
      : statuses.every((s) => s === 'synced')
        ? 'synced'
        : 'partial';

  const log: SyncLog = {
    id: `sync-${startedAt}`,
    source: connector.id,
    startedAt,
    finishedAt: now().toISOString(),
    modules: Object.fromEntries(Object.entries(outcomes).map(([k, o]) => [k, { status: o.status, records: o.records, error: o.error }])),
    recordsUpdated: Object.values(outcomes).reduce((s, o) => s + o.changed, 0),
  };
  return { dataset, log, modules: outcomes, overall };
}
