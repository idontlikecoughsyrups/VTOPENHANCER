import { z } from 'zod';
import type { AcademicDataset, SyncModule } from '@/types/models';
import { moduleRecords } from './datasetModules';
import type { ModuleResult, VtopConnector } from './types';

/**
 * Imports a VTOP Enhancer export file (see services/data/exportData.ts).
 * Records are re-validated by the sync engine; the file is only parsed here.
 * Future formats (calendar PDF, ICS) plug in as additional parsers.
 */
export const ExportFileSchema = z.object({
  app: z.literal('vtop-enhancer'),
  formatVersion: z.literal(1),
  exportedAt: z.string(),
  dataset: z.record(z.string(), z.unknown()),
});

export function parseExportFile(text: string): { ok: true; dataset: Partial<AcademicDataset> } | { ok: false; error: string } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' };
  }
  const parsed = ExportFileSchema.safeParse(json);
  if (!parsed.success) return { ok: false, error: 'This is not a VTOP Enhancer export file (format version 1).' };
  return { ok: true, dataset: parsed.data.dataset as Partial<AcademicDataset> };
}

export class ManualImportConnector implements VtopConnector {
  readonly id = 'manual-import' as const;
  readonly label = 'Imported file';
  constructor(private dataset: Partial<AcademicDataset>) {}
  async availability() {
    return { available: true, reason: null };
  }
  async session() {
    return 'connected' as const;
  }
  async fetchModule(module: SyncModule): Promise<ModuleResult> {
    const full = { profile: null, ...this.dataset } as AcademicDataset;
    const field = moduleRecords(full, module);
    if (!field.length) return { kind: 'unavailable', reason: 'Not included in the imported file.' };
    return { kind: 'ok', records: field };
  }
}
