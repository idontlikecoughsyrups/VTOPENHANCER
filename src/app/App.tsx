import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { RequireData } from '@/components/common/RequireData';
import { useOnline } from '@/hooks/useOnline';
import { useSyncAction } from '@/hooks/useSyncAction';
import { useSettings } from '@/stores/settingsStore';
import { DashboardPage } from '@/pages/DashboardPage';
import { AttendancePage } from '@/pages/AttendancePage';
import { TimetablePage } from '@/pages/TimetablePage';
import { CalendarPage } from '@/pages/CalendarPage';
import { MarksPage } from '@/pages/MarksPage';
import { ExamsPage } from '@/pages/ExamsPage';
import { CourseDetailPage, CoursesPage } from '@/pages/CoursesPage';
import { AssignmentsPage } from '@/pages/AssignmentsPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { LockScreen } from '@/components/common/LockScreen';
import { bootstrapStorage, useLock } from '@/services/security/appLock';

const queryClient = new QueryClient({ defaultOptions: { queries: { networkMode: 'offlineFirst', retry: 1 } } });

function useBootstrap() {
  const phase = useLock((s) => s.phase);
  useEffect(() => {
    void bootstrapStorage();
  }, []);
  return phase;
}

function useThemeEffect() {
  const theme = useSettings((s) => s.theme);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && !!mq?.matches);
      document.documentElement.classList.toggle('dark', dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#020617' : '#ffffff');
    };
    apply();
    mq?.addEventListener?.('change', apply);
    return () => mq?.removeEventListener?.('change', apply);
  }, [theme]);
}

/** Optional sync when connectivity returns. Never runs while offline. */
function useAutoSyncOnReconnect() {
  const online = useOnline();
  const enabled = useSettings((s) => s.autoSyncOnReconnect);
  const { run, canSync } = useSyncAction();
  const [wasOffline, setWasOffline] = useState(false);
  useEffect(() => {
    if (!online) setWasOffline(true);
    else if (wasOffline) {
      setWasOffline(false);
      if (enabled && canSync) void run();
    }
  }, [online, wasOffline, enabled, canSync, run]);
}

function Shell() {
  useThemeEffect();
  useAutoSyncOnReconnect();
  const g = (el: React.ReactNode) => <RequireData>{el}</RequireData>;
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={g(<DashboardPage />)} />
        <Route path="attendance" element={g(<AttendancePage />)} />
        <Route path="timetable" element={g(<TimetablePage />)} />
        <Route path="calendar" element={g(<CalendarPage />)} />
        <Route path="marks" element={g(<MarksPage />)} />
        <Route path="exams" element={g(<ExamsPage />)} />
        <Route path="courses" element={g(<CoursesPage />)} />
        <Route path="courses/:id" element={g(<CourseDetailPage />)} />
        <Route path="assignments" element={g(<AssignmentsPage />)} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export function App() {
  const phase = useBootstrap();
  if (phase === 'locked') return <LockScreen />;
  if (phase === 'checking') return <div className="grid min-h-dvh place-items-center text-sm muted" role="status">Loading your data…</div>;
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
