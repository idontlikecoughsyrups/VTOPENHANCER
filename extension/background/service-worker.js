// VTOP Enhancer Connector — Phase 1 skeleton.
//
// What it does now: answers PING so the app can detect it, and answers every FETCH with
// UNSUPPORTED, because no VTOPCC page has been verified yet.
//
// Rules for Phase 4 (see docs/VTOPCC_VERIFICATION.md):
//  - Only ever touch https://vtopcc.vit.ac.in/*.
//  - Never read <input type="password">, the login form, or the CAPTCHA.
//  - Only fetch pages the logged-in student can already open, one at a time, with backoff.
//  - Return parsed academic records only. No raw HTML, cookies or tokens leave the extension.

const VERSION = chrome.runtime.getManifest().version;

chrome.runtime.onMessageExternal.addListener((msg, sender, sendResponse) => {
  // Only the origins in manifest.externally_connectable can reach this listener.
  switch (msg?.type) {
    case 'PING':
      sendResponse({ ok: true, version: VERSION });
      break;
    case 'SESSION':
      // Phase 4: detect a logged-in VTOPCC tab without reading credentials.
      sendResponse({ ok: true, session: 'unknown' });
      break;
    case 'FETCH':
      sendResponse({ ok: false, code: 'UNSUPPORTED', error: `Module "${msg.module}" is not implemented yet.` });
      break;
    default:
      sendResponse({ ok: false, error: 'Unknown request.' });
  }
  return false;
});
