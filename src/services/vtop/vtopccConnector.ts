/**
 * VTOP Chennai connector: talks to the VTOP Enhancer browser extension.
 *
 * STATUS: the bridge, request queue, session classifier and parser registry exist, but no
 * VTOPCC page has been verified yet, so every module reports "unavailable". Nothing here contacts vtopcc.vit.ac.in directly: a web page on
 * another origin cannot read VTOP's authenticated pages (same-origin policy, cookie scope).
 * The extension, scoped to https://vtopcc.vit.ac.in/*, does the reading inside the student's
 * own logged-in tab and hands back parsed academic records only.
 *
 * See docs/ARCHITECTURE.md → "Phase 4 verification checklist".
 */
import type { SyncModule } from '@/types/models';
import type { ConnectorAvailability, ModuleResult, SessionState, VtopConnector } from './types';
import type { BridgeRequest, BridgeResponse } from './vtopcc/protocol';
import { verifiedModules } from './vtopcc/parsers';

export const VTOPCC_ORIGIN = 'https://vtopcc.vit.ac.in';
export const VTOPCC_LOGIN_URL = `${VTOPCC_ORIGIN}/vtop/`;

/** Set at build time once the extension is published / loaded unpacked. */
const EXTENSION_ID: string | undefined = import.meta.env.VITE_VTOP_EXTENSION_ID;

/** Modules the app will ask for: those whose parser is marked verified in the registry. */
export const VERIFIED_MODULES: ReadonlySet<SyncModule> = new Set<SyncModule>(verifiedModules());

interface ChromeLike {
  runtime?: { sendMessage?: (id: string, msg: unknown, cb: (res: unknown) => void) => void; lastError?: { message?: string } };
}

function sendToExtension(msg: BridgeRequest, timeoutMs = 4000): Promise<BridgeResponse | null> {
  const chromeApi = (globalThis as unknown as { chrome?: ChromeLike }).chrome;
  if (!EXTENSION_ID || !chromeApi?.runtime?.sendMessage) return Promise.resolve(null);
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), timeoutMs);
    chromeApi.runtime!.sendMessage!(EXTENSION_ID, msg, (res) => {
      clearTimeout(t);
      resolve(chromeApi.runtime?.lastError ? null : ((res as BridgeResponse) ?? null));
    });
  });
}

export class VtopccConnector implements VtopConnector {
  readonly id = 'vtopcc' as const;
  readonly label = 'VTOP Chennai';

  async availability(): Promise<ConnectorAvailability> {
    const res = await sendToExtension({ type: 'PING' });
    if (!res || !res.ok) {
      return {
        available: false,
        reason: 'The VTOP Enhancer browser extension is not installed or not reachable. Live VTOP sync needs it (Chrome/Chromium desktop).',
      };
    }
    return { available: true, reason: null };
  }

  async session(): Promise<SessionState> {
    const res = await sendToExtension({ type: 'SESSION' });
    if (res && res.ok && 'session' in res) return res.session;
    return 'unknown';
  }

  async fetchModule(module: SyncModule, ctx: { semesterId: string | null }): Promise<ModuleResult> {
    if (!VERIFIED_MODULES.has(module)) {
      return { kind: 'unavailable', reason: 'Not yet verified against the real VTOPCC portal.' };
    }
    const res = await sendToExtension({ type: 'FETCH', module, semesterId: ctx.semesterId }, 20000);
    if (!res) return { kind: 'error', error: 'The browser extension did not respond.', retryable: true };
    if (!res.ok) {
      if (res.code === 'REAUTH') return { kind: 'reauth', reason: 'Your VTOP session has expired. Log in again on VTOP.' };
      if (res.code === 'PORTAL_CHANGED') return { kind: 'error', error: 'VTOP page layout changed; this module needs an update.', retryable: false };
      if (res.code === 'NO_VTOP_TAB') return { kind: 'reauth', reason: 'Open VTOP in a tab and log in, then sync again.' };
      if (res.code === 'UNSUPPORTED') return { kind: 'unavailable', reason: res.error };
      return { kind: 'error', error: res.error, retryable: res.code === 'NETWORK' };
    }
    return 'records' in res ? { kind: 'ok', records: res.records } : { kind: 'error', error: 'Unexpected response.', retryable: false };
  }
}
