import { buildSampleDataset } from '@/data/mock/sampleData';
import type { AcademicDataset, SyncModule } from '@/types/models';
import { moduleRecords } from './datasetModules';
import type { FetchContext, ModuleResult, VtopConnector } from './types';

export interface MockOptions {
  now?: () => Date;
  /** Simulated latency per module (ms). */
  latencyMs?: number;
  /** Force specific modules to fail, for demos and tests. */
  failModules?: Partial<Record<SyncModule, ModuleResult>>;
}

/** Serves clearly labelled SAMPLE data. Every record has meta.sourcePortal = "mock". */
export class MockVtopConnector implements VtopConnector {
  readonly id = 'mock' as const;
  readonly label = 'Sample data';
  private data: AcademicDataset | null = null;
  constructor(private opts: MockOptions = {}) {}

  async availability() {
    return { available: true, reason: null };
  }
  async session() {
    return 'connected' as const;
  }
  async fetchModule(module: SyncModule, ctx?: FetchContext): Promise<ModuleResult> {
    if (this.opts.latencyMs) await new Promise((r) => setTimeout(r, this.opts.latencyMs));
    const forced = this.opts.failModules?.[module];
    if (forced) return forced;
    this.data ??= buildSampleDataset({ now: this.opts.now?.() ?? new Date() });
    const current = this.data.profile!.currentSemesterId;
    const sem = ctx?.semesterId ?? current;
    if (sem !== current) return this.pastSemester(module, sem);
    return { kind: 'ok', records: moduleRecords(this.data, module) };
  }

  /** Past sample semesters only have grades (and courses derived from them). */
  private pastSemester(module: SyncModule, sem: string): ModuleResult {
    const ds = this.data!;
    if (!ds.semesters.some((s) => s.id === sem)) return { kind: 'error', error: `Unknown semester ${sem}.`, retryable: false };
    if (module === 'profile' || module === 'semesters' || module === 'grades') return { kind: 'ok', records: moduleRecords(ds, module) };
    if (module === 'courses') {
      return {
        kind: 'ok',
        records: ds.grades
          .filter((g) => g.semesterId === sem)
          .map((g) => ({
            id: g.courseId, code: g.courseCode, title: g.courseTitle, type: g.courseCode.endsWith('P') ? 'lab' : 'theory',
            category: null, credits: g.credits, faculty: null, slot: null, venue: null, classNumber: null, semesterId: sem,
            meta: { ...g.meta, sourceModule: 'courses', recordId: g.courseId },
          })),
      };
    }
    return { kind: 'unavailable', reason: 'Sample data covers this module for the current semester only.' };
  }
}
