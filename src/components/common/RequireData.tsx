import type { ReactNode } from 'react';
import { useData } from '@/stores/dataStore';
import { ConnectPanel } from './ConnectPanel';

export function RequireData({ children }: { children: ReactNode }) {
  const mode = useData((s) => s.mode);
  const hasProfile = useData((s) => s.dataset.profile !== null || s.dataset.courses.length > 0);
  if (mode === 'none' || !hasProfile) return <ConnectPanel />;
  return <>{children}</>;
}
