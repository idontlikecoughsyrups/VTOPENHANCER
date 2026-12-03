import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { idbStorage } from '@/database/db';
import { emptyDataset, type AcademicDataset, type DataSource, type PersonalReminder, type SyncLog, type SyncModule } from '@/types/models';
import { runSync, type ModuleOutcome, type SyncResult } from '@/services/sync/syncEngine';
import type { VtopConnector } from '@/services/vtop/types';
import { diffDatasets, hasChanges, snapshotOf, type AttendanceSnapshot, type SyncChanges } from '@/services/sync/changes';

/** Modules whose records belong to one semester; cleared when the semester changes. */
const SEMESTER_SCOPED = ['courses', 'attendance', 'attendanceHistory', 'timetable', 'calendar', 'assessments', 'exams', 'assignments'] as const;

export function clearSemesterScoped(ds: AcademicDataset): AcademicDataset {
  const out = { ...ds };
  for (const k of SEMESTER_SCOPED) (out as Record<string, unknown>)[k] = [];
  return out;
}

export type ConnectionMode = 'none' | DataSource;

interface DataState {
  mode: ConnectionMode;
  dataset: AcademicDataset;
  lastSuccessfulSync: string | null;
  lastSyncAttempt: string | null;
  lastResult: SyncResult['overall'] | null;
  moduleOutcomes: Partial<Record<SyncModule, ModuleOutcome>>;
  syncLogs: SyncLog[];
  syncing: boolean;
  syncingModule: SyncModule | null;
  selectedSemesterId: string | null;
  /** Semester the semester-scoped modules were last synced for. */
  syncedSemesterId: string | null;
  lastChanges: SyncChanges | null;
  attendanceSnapshots: AttendanceSnapshot[];
  reminders: PersonalReminder[];
  readNotificationIds: string[];
  dismissedNotificationIds: string[];

  sync: (connector: VtopConnector) => Promise<SyncResult>;
  setMode: (mode: ConnectionMode) => void;
  disconnect: () => void;
  selectSemester: (id: string | null) => void;
  addReminder: (r: Omit<PersonalReminder, 'id' | 'createdAt' | 'done'>) => void;
  toggleReminder: (id: string) => void;
  deleteReminder: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllRead: (ids: string[]) => void;
  dismissNotification: (id: string) => void;
  resetAll: () => void;
}

const initial = {
  mode: 'none' as ConnectionMode,
  dataset: emptyDataset(),
  lastSuccessfulSync: null,
  lastSyncAttempt: null,
  lastResult: null,
  moduleOutcomes: {},
  syncLogs: [] as SyncLog[],
  syncing: false,
  syncingModule: null,
  selectedSemesterId: null,
  syncedSemesterId: null as string | null,
  lastChanges: null as SyncChanges | null,
  attendanceSnapshots: [] as AttendanceSnapshot[],
  reminders: [] as PersonalReminder[],
  readNotificationIds: [] as string[],
  dismissedNotificationIds: [] as string[],
};

const uid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export const useData = create<DataState>()(
  persist(
    (set, get) => ({
      ...initial,

      async sync(connector) {
        if (get().syncing) throw new Error('A sync is already running.');
        // Switching source (e.g. sample → real) starts from an empty dataset so sample
        // records can never appear as real ones.
        const sameSource = get().mode === connector.id;
        const requested = get().selectedSemesterId;
        const sameSemester = !requested || requested === get().syncedSemesterId;
        let previous = sameSource ? get().dataset : emptyDataset();
        // Switching semester: never show one semester's attendance under another's name.
        if (!sameSemester) previous = clearSemesterScoped(previous);
        set({ syncing: true, syncingModule: null, lastSyncAttempt: new Date().toISOString(), ...(sameSource && sameSemester ? {} : { moduleOutcomes: {} }) });
        try {
          const result = await runSync(connector, previous, {
            semesterId: requested,
            spacingMs: connector.id === 'vtopcc' ? 400 : 0,
            onProgress: (m, o) => set((s) => ({ syncingModule: m, moduleOutcomes: { ...s.moduleOutcomes, [m]: o } })),
          });
          const success = result.overall === 'synced' || result.overall === 'partial';
          const at = result.log.finishedAt ?? new Date().toISOString();
          const hadData = previous.attendance.length + previous.timetable.length + previous.assessments.length > 0;
          const changes = success && sameSource && sameSemester && hadData ? diffDatasets(previous, result.dataset, result.log.id, at) : null;
          set((s) => ({
            dataset: result.dataset,
            mode: success || sameSource ? connector.id : s.mode === 'none' ? connector.id : s.mode,
            lastResult: result.overall,
            lastSuccessfulSync: success ? at : sameSource ? s.lastSuccessfulSync : null,
            syncLogs: [result.log, ...s.syncLogs].slice(0, 20),
            syncedSemesterId: success ? (requested ?? result.dataset.profile?.currentSemesterId ?? null) : s.syncedSemesterId,
            // Keep the most recent non-empty change set until a newer one replaces it.
            lastChanges: !sameSource || !sameSemester ? null : hasChanges(changes) ? changes : s.lastChanges,
            attendanceSnapshots:
              success && result.dataset.attendance.length
                ? [...(sameSource && sameSemester ? s.attendanceSnapshots : []), snapshotOf(result.dataset, at)].slice(-60)
                : s.attendanceSnapshots,
          }));
          return result;
        } finally {
          set({ syncing: false, syncingModule: null });
        }
      },

      setMode: (mode) => set({ mode }),
      disconnect: () =>
        set({ mode: 'none', dataset: emptyDataset(), moduleOutcomes: {}, lastSuccessfulSync: null, lastResult: null, selectedSemesterId: null, syncedSemesterId: null, lastChanges: null, attendanceSnapshots: [] }),
      selectSemester: (id) => set({ selectedSemesterId: id }),
      addReminder: (r) =>
        set((s) => ({ reminders: [...s.reminders, { ...r, id: uid(), done: false, createdAt: new Date().toISOString() }] })),
      toggleReminder: (id) => set((s) => ({ reminders: s.reminders.map((r) => (r.id === id ? { ...r, done: !r.done } : r)) })),
      deleteReminder: (id) => set((s) => ({ reminders: s.reminders.filter((r) => r.id !== id) })),
      markNotificationRead: (id) => set((s) => ({ readNotificationIds: [...new Set([...s.readNotificationIds, id])] })),
      markAllRead: (ids) => set((s) => ({ readNotificationIds: [...new Set([...s.readNotificationIds, ...ids])] })),
      dismissNotification: (id) => set((s) => ({ dismissedNotificationIds: [...new Set([...s.dismissedNotificationIds, id])] })),
      resetAll: () => set({ ...initial, dataset: emptyDataset() }),
    }),
    {
      name: 'academic-data',
      skipHydration: true,
      storage: createJSONStorage(() => idbStorage),
      version: 1,
      partialize: (s) => {
        const rest: Partial<DataState> = { ...s };
        delete rest.syncing;
        delete rest.syncingModule;
        return rest;
      },
    },
  ),
);
