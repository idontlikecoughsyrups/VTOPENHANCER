import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { idbStorage } from '@/database/db';
import { emptyDataset, type AcademicDataset, type DataSource, type PersonalReminder, type SyncLog, type SyncModule } from '@/types/models';
import { runSync, type ModuleOutcome, type SyncResult } from '@/services/sync/syncEngine';
import type { VtopConnector } from '@/services/vtop/types';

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
        const previous = sameSource ? get().dataset : emptyDataset();
        set({ syncing: true, syncingModule: null, lastSyncAttempt: new Date().toISOString(), ...(sameSource ? {} : { moduleOutcomes: {} }) });
        try {
          const result = await runSync(connector, previous, {
            spacingMs: connector.id === 'vtopcc' ? 400 : 0,
            onProgress: (m, o) => set((s) => ({ syncingModule: m, moduleOutcomes: { ...s.moduleOutcomes, [m]: o } })),
          });
          const success = result.overall === 'synced' || result.overall === 'partial';
          set((s) => ({
            dataset: result.dataset,
            mode: success || sameSource ? connector.id : s.mode === 'none' ? connector.id : s.mode,
            lastResult: result.overall,
            lastSuccessfulSync: success ? (result.log.finishedAt ?? new Date().toISOString()) : sameSource ? s.lastSuccessfulSync : null,
            syncLogs: [result.log, ...s.syncLogs].slice(0, 20),
          }));
          return result;
        } finally {
          set({ syncing: false, syncingModule: null });
        }
      },

      setMode: (mode) => set({ mode }),
      disconnect: () =>
        set({ mode: 'none', dataset: emptyDataset(), moduleOutcomes: {}, lastSuccessfulSync: null, lastResult: null, selectedSemesterId: null }),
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
