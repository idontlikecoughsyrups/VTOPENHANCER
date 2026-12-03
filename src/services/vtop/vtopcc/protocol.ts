/** Messages between the app, the extension service worker and the VTOP-tab content script. */
import type { SyncModule } from '@/types/models';
import type { SessionState } from '../types';

export type BridgeRequest =
  | { type: 'PING' }
  | { type: 'SESSION' }
  | { type: 'FETCH'; module: SyncModule; semesterId: string | null };

export type BridgeErrorCode = 'REAUTH' | 'UNSUPPORTED' | 'PORTAL_CHANGED' | 'NETWORK' | 'NO_VTOP_TAB' | 'RATE_LIMITED';

export type BridgeResponse =
  | { ok: true; version: string; verifiedModules: SyncModule[] }
  | { ok: true; session: SessionState }
  | { ok: true; records: unknown[] }
  | { ok: false; error: string; code?: BridgeErrorCode };
