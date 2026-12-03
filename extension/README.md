# VTOP Enhancer Connector (Chrome MV3)

**Status: skeleton.** It installs and lets the app detect it, but it does not read any VTOP page yet. Every data request returns `UNSUPPORTED` until a parser is verified against a real, authorized VTOPCC session (Phase 4).

## Load it for development
1. Open `chrome://extensions`, turn on Developer mode, click **Load unpacked**, choose this `extension/` folder.
2. Copy the extension ID and start the app with `VITE_VTOP_EXTENSION_ID=<id> npm run dev`.
3. In the app, **Connect VTOP** will now report "Extension found". Modules still show *Unavailable*.

## Permissions
- `host_permissions`: only `https://vtopcc.vit.ac.in/*`.
- No `cookies`, `tabs`, `storage`, `webRequest` or broad host permissions.
- `externally_connectable`: only the local dev/preview origins. Add the production app origin when it exists.
