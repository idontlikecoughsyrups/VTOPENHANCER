# VTOP Enhancer Connector (Chrome MV3)

**Status:** the bridge works (verified loading in Chrome: PING, SESSION and FETCH answer correctly), but **no VTOP page parser is verified yet**, so every data request returns `UNSUPPORTED`. See `docs/VTOPCC_VERIFICATION.md`.

## Build and load
```bash
npm run build:extension          # writes extension/dist/{background,content}.js
```
1. `chrome://extensions` → Developer mode → **Load unpacked** → choose this `extension/` folder.
2. Copy the extension ID and run the app with `VITE_VTOP_EXTENSION_ID=<id> npm run dev` (or `build` + `preview`).
3. In the app, **Connect VTOP** reports "Extension found" and offers **Sync from VTOP**. Modules show *Unavailable* until verified.

## How it works
- `src/background.ts` (service worker) accepts messages only from origins in `externally_connectable`, finds an open `vtopcc.vit.ac.in` tab and forwards the request.
- `src/content.ts` runs in that tab, accepts messages only from this extension's service worker, and makes same-origin requests for verified modules through the rate-limited queue. It never reads the login form, password fields or CAPTCHA.
- Only parsed academic records go back to the app. No HTML, cookies or tokens leave the extension.

## Permissions
- `host_permissions`: only `https://vtopcc.vit.ac.in/*` (also lets the service worker find VTOP tabs without the broad `tabs` permission).
- Content script matches the same origin only.
- No `cookies`, `tabs`, `storage`, `webRequest`, `scripting` or other host permissions.
- `externally_connectable`: local dev/preview origins only. Add the production app origin when it exists.
