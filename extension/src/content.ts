/**
 * VTOP Enhancer Connector: content script on https://vtopcc.vit.ac.in/* tabs.
 * Accepts messages ONLY from this extension's own service worker. It does not observe
 * the page, read forms, or touch the login/CAPTCHA elements.
 */
import { fetchModule, createQueue } from '@/services/vtop/vtopcc/portalClient';
import { VTOPCC_SESSION_RULES, classifyResponse } from '@/services/vtop/vtopcc/sessionRules';
import type { BridgeRequest, BridgeResponse } from '@/services/vtop/vtopcc/protocol';

/** Phase 4: set to the verified selector of the page's CSRF token, if VTOP uses one. */
const CSRF_SELECTOR: string | null = null;

const queue = createQueue();
const deps = {
  fetch: window.fetch.bind(window),
  parseHtml: (html: string) => new DOMParser().parseFromString(html, 'text/html'),
  readCsrf: () => (CSRF_SELECTOR ? (document.querySelector<HTMLInputElement | HTMLMetaElement>(CSRF_SELECTOR)?.getAttribute('value') ?? document.querySelector<HTMLMetaElement>(CSRF_SELECTOR)?.content ?? null) : null),
  queue,
};

chrome.runtime.onMessage.addListener((msg: BridgeRequest, sender, sendResponse: (r: BridgeResponse) => void) => {
  if (sender.id !== chrome.runtime.id || sender.tab) return false; // only our service worker
  if (msg.type === 'SESSION') {
    const verdict = classifyResponse(location.href, document.body?.innerText ?? '', VTOPCC_SESSION_RULES);
    sendResponse({ ok: true, session: verdict === 'authenticated' ? 'connected' : verdict === 'logged-out' ? 'expired' : 'unknown' });
    return false;
  }
  if (msg.type === 'FETCH') {
    fetchModule(msg.module, msg.semesterId, deps).then(sendResponse);
    return true;
  }
  return false;
});
