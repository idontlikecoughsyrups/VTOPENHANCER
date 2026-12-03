import { buildSampleDataset } from '@/data/mock/sampleData';
import type { AcademicDataset, SyncModule } from '@/types/models';
import { moduleRecords } from './datasetModules';
import type { ModuleResult, VtopConnector } from './types';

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
  async fetchModule(module: SyncModule): Promise<ModuleResult> {
    if (this.opts.latencyMs) await new Promise((r) => setTimeout(r, this.opts.latencyMs));
    const forced = this.opts.failModules?.[module];
    if (forced) return forced;
    this.data ??= buildSampleDataset({ now: this.opts.now?.() ?? new Date() });
    return { kind: 'ok', records: moduleRecords(this.data, module) };
  }
}
