import { useMemo } from 'react';
import { useData } from '@/stores/dataStore';
import { useSettings } from '@/stores/settingsStore';
import { attendanceOverview, courseAttendance, deriveNotifications } from '@/services/insights';
import { useOnline } from './useOnline';

export function useAttendanceRows() {
  const dataset = useData((s) => s.dataset);
  const attendanceTarget = useSettings((s) => s.attendanceTarget);
  const safetyBuffer = useSettings((s) => s.safetyBuffer);
  return useMemo(() => {
    const rows = courseAttendance(dataset, { attendanceTarget, safetyBuffer });
    return { rows, overview: attendanceOverview(rows) };
  }, [dataset, attendanceTarget, safetyBuffer]);
}

export function useNotifications(now: Date) {
  const dataset = useData((s) => s.dataset);
  const lastSuccessfulSync = useData((s) => s.lastSuccessfulSync);
  const lastResult = useData((s) => s.lastResult);
  const read = useData((s) => s.readNotificationIds);
  const dismissed = useData((s) => s.dismissedNotificationIds);
  const changes = useData((s) => s.lastChanges);
  const settings = useSettings();
  const day = now.toDateString();
  return useMemo(() => {
    const all = deriveNotifications(dataset, settings, { now, lastSuccessfulSync, lastResult, changes });
    return all.filter((n) => !dismissed.includes(n.id)).map((n) => ({ ...n, read: read.includes(n.id) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset, settings, lastSuccessfulSync, lastResult, changes, read, dismissed, day]);
}

export type Freshness = 'sample' | 'imported' | 'live' | 'cached' | 'none';

/** Live = fetched from VTOPCC within 15 minutes while online. Everything else is cached. */
export function useFreshness(now: Date): Freshness {
  const mode = useData((s) => s.mode);
  const last = useData((s) => s.lastSuccessfulSync);
  const online = useOnline();
  if (mode === 'none' || !last) return 'none';
  if (mode === 'mock') return 'sample';
  if (mode === 'manual-import') return 'imported';
  return online && now.getTime() - new Date(last).getTime() < 15 * 60_000 ? 'live' : 'cached';
}
