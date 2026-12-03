# Security & Privacy

VTOP Enhancer is an independent student project. **It is not an official VIT product.**

## What we guarantee in the current code
- The app never renders a login form for VTOP. **Connect VTOP** opens the genuine `https://vtopcc.vit.ac.in/vtop/` in a new tab.
- No code reads, stores or transmits a VTOP password. The extension skeleton has no content script and no access to form fields.
- CAPTCHA is completed by the student on VTOP. Nothing automates or bypasses it.
- There is no backend, analytics, tracking script or remote database. No third-party fonts or CDNs are loaded.
- Academic data is stored only in this browser's IndexedDB. Export, import, disconnect and clear-all controls are in Settings.
- The extension's host permission is limited to `https://vtopcc.vit.ac.in/*` and it accepts messages only from the configured app origins.

## Optional app lock and encryption
- Off by default. Turn it on in **Settings → Security** with an app passphrase (never your VTOP password).
- Key: PBKDF2-SHA-256, 600,000 iterations, random 16-byte salt. Cipher: AES-GCM 256 with a fresh 12-byte IV per write.
- Every stored document (academic data, settings, reminders) is encrypted. Only the salt and a verifier blob are stored in clear (`__crypto_meta`).
- The derived key is non-extractable and kept in memory only. Reloading or **Lock now** forgets it.
- While locked the app neither reads nor writes storage, so an empty state can never overwrite encrypted data.
- No recovery: a forgotten passphrase means deleting local data and syncing again.
- Threat model: protects data at rest (a copied browser profile, someone browsing DevTools later). It does not protect against malware running in the browser while the app is unlocked, and it does not hide that the app is installed.
- Verified by `e2e/offline-and-lock.mjs`: IndexedDB rows are ciphertext, wrong passphrase rejected, works offline.

## Offline
- A hand-written service worker (`build/sw-template.js`) precaches this app's own built files only and never intercepts other origins.
- Verified by `e2e/offline-and-lock.mjs`: after one online visit, every section loads with cached data in Chrome's offline mode.

## Still not done
- No real VTOPCC data is read yet (Phase 4).

## Rules for Phase 4 code
- Never query or read `input[type=password]`, the login form, or CAPTCHA elements.
- Only parse pages the logged-in student can already open; no privilege escalation, no undocumented endpoint guessing.
- One request at a time, spacing ≥ 400 ms, exponential backoff, stop on session expiry.
- Send only parsed academic records to the app. No raw HTML, cookies or tokens leave the extension.
- Never fall back to sample data when a real sync fails.
- Automated tests must never use real credentials.
