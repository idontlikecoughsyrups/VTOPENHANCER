import type { AcademicDataset, PersonalReminder, UserSettings } from '@/types/models';

export interface ExportFile {
  app: 'vtop-enhancer';
  formatVersion: 1;
  exportedAt: string;
  dataset: AcademicDataset;
  reminders: PersonalReminder[];
  settings: UserSettings;
}

/** Build the export payload. Contains academic data only. No credentials exist to export. */
export function buildExport(dataset: AcademicDataset, reminders: PersonalReminder[], settings: UserSettings, now = new Date()): ExportFile {
  return { app: 'vtop-enhancer', formatVersion: 1, exportedAt: now.toISOString(), dataset, reminders, settings };
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
