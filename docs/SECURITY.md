# Security & Privacy

VTOP Enhancer is an independent student project. **It is not an official VIT product.**

## What we guarantee in the current code
- The app never renders a login form for VTOP. **Connect VTOP** opens the genuine `https://vtopcc.vit.ac.in/vtop/` in a new tab.
- No code reads, stores or transmits a VTOP password. The extension skeleton has no content script and no access to form fields.
- CAPTCHA is completed by the student on VTOP. Nothing automates or bypasses it.
- There is no backend, analytics, tracking script or remote database. No third-party fonts or CDNs are loaded.
- Academic data is stored only in this browser's IndexedDB. Export, import, disconnect and clear-all controls are in Settings.
- The extension's host permission is limited to `https://vtopcc.vit.ac.in/*` and it accepts messages only from the configured app origins.

## What is NOT done yet (do not claim it)
- **Local data is not encrypted.** Optional Web Crypto encryption with a user passphrase and an app lock are planned for Phase 3; their toggles are disabled and say so.
- **Offline support is not yet verified.** Data persists across reloads, but there is no service worker yet, so the app shell itself needs a network to load.
- No real VTOPCC data is read yet.

## Rules for Phase 4 code
- Never query or read `input[type=password]`, the login form, or CAPTCHA elements.
- Only parse pages the logged-in student can already open; no privilege escalation, no undocumented endpoint guessing.
- One request at a time, spacing ≥ 400 ms, exponential backoff, stop on session expiry.
- Send only parsed academic records to the app. No raw HTML, cookies or tokens leave the extension.
- Never fall back to sample data when a real sync fails.
- Automated tests must never use real credentials.
