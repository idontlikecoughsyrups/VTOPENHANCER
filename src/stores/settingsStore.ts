import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { idbStorage } from '@/database/db';
import type { UserSettings } from '@/types/models';

export const DEFAULT_SETTINGS: UserSettings = {
  attendanceTarget: 0.75, // provisional default, NOT verified VIT policy
  safetyBuffer: 2,
  theme: 'light',
  defaultSemesterId: null,
  notifications: {
    'attendance-below': true,
    'attendance-near': true,
    'exam-upcoming': true,
    'deadline-upcoming': true,
    'calendar-event': true,
    'timetable-changed': true,
    'marks-new': true,
    'sync-failed': true,
    'data-stale': true,
  },
  autoSyncOnReconnect: false,
  appLockEnabled: false,
};

interface SettingsState extends UserSettings {
  update: (patch: Partial<UserSettings>) => void;
  reset: () => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      update: (patch) => set(patch),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    { name: 'settings', storage: createJSONStorage(() => idbStorage), version: 1, skipHydration: true },
  ),
);
