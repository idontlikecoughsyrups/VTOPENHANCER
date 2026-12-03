import { useCallback, useState } from 'react';
import { useData } from '@/stores/dataStore';
import { MockVtopConnector } from '@/services/vtop/mockConnector';
import { VtopccConnector } from '@/services/vtop/vtopccConnector';
import type { VtopConnector } from '@/services/vtop/types';
import type { SyncResult } from '@/services/sync/syncEngine';

export function connectorForMode(mode: string): VtopConnector | null {
  if (mode === 'mock') return new MockVtopConnector({ latencyMs: 120 });
  if (mode === 'vtopcc') return new VtopccConnector();
  return null;
}

export function useSyncAction() {
  const sync = useData((s) => s.sync);
  const mode = useData((s) => s.mode);
  const syncing = useData((s) => s.syncing);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<SyncResult | null>(null);

  const run = useCallback(
    async (connector?: VtopConnector) => {
      const c = connector ?? connectorForMode(mode);
      if (!c) {
        setError(mode === 'manual-import' ? 'Imported data cannot be re-synced. Import a newer file instead.' : 'Connect a data source first.');
        return null;
      }
      setError(null);
      try {
        const r = await sync(c);
        setLast(r);
        if (r.overall === 'unavailable') setError('No modules could be synced from this source yet.');
        return r;
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        return null;
      }
    },
    [sync, mode],
  );
  return { run, syncing, error, last, canSync: mode === 'mock' || mode === 'vtopcc' };
}
