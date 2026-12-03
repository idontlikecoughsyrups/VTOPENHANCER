/**
 * VTOP Enhancer Connector: service worker.
 * Routes requests from the app (only origins in manifest.externally_connectable) to the
 * content script running in the student's own VTOPCC tab. Holds no data and no secrets.
 */
import type { BridgeRequest, BridgeResponse } from '@/services/vtop/vtopcc/protocol';
import { verifiedModules } from '@/services/vtop/vtopcc/parsers';

const VTOP_TABS = 'https://vtopcc.vit.ac.in/*';

async function findVtopTab(): Promise<number | null> {
  // Host permission for vtopcc lets us see these tabs' URLs without the broad "tabs" permission.
  const tabs = await chrome.tabs.query({ url: VTOP_TABS });
  return tabs.find((t) => t.active)?.id ?? tabs[0]?.id ?? null;
}

async function handle(msg: BridgeRequest): Promise<BridgeResponse> {
  switch (msg?.type) {
    case 'PING':
      return { ok: true, version: chrome.runtime.getManifest().version, verifiedModules: verifiedModules() };
    case 'SESSION': {
      const tab = await findVtopTab();
      if (tab === null) return { ok: true, session: 'not-connected' };
      try {
        return (await chrome.tabs.sendMessage(tab, msg)) as BridgeResponse;
      } catch {
        return { ok: true, session: 'unknown' };
      }
    }
    case 'FETCH': {
      if (!verifiedModules().includes(msg.module)) return { ok: false, code: 'UNSUPPORTED', error: `Module "${msg.module}" is not verified yet.` };
      const tab = await findVtopTab();
      if (tab === null) return { ok: false, code: 'NO_VTOP_TAB', error: 'Open VTOP in a tab and log in.' };
      try {
        return (await chrome.tabs.sendMessage(tab, msg)) as BridgeResponse;
      } catch {
        return { ok: false, code: 'NO_VTOP_TAB', error: 'Reload your VTOP tab and try again.' };
      }
    }
    default:
      return { ok: false, error: 'Unknown request.' };
  }
}

chrome.runtime.onMessageExternal.addListener((msg, _sender, sendResponse) => {
  handle(msg as BridgeRequest).then(sendResponse, (e) => sendResponse({ ok: false, error: String(e) }));
  return true; // async response
});
