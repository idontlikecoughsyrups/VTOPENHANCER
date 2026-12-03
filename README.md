# VTOP Enhancer

*Your entire VIT academic life, simplified.*

An offline-first academic companion for **VIT Chennai** students: attendance with skip/recovery maths, timetable, academic calendar, marks, GPA/CGPA what-if, exams, deadlines and notifications, all stored on your device.

> **Independent student project. Not an official VIT product.** It never asks for, reads or stores your VTOP password.

## Status

| | |
|---|---|
| Works now | Every section on clearly labelled **sample data** or an imported export file. Attendance calculator, GPA/CGPA, change detection, trends, semester switching, IndexedDB persistence, **offline after first visit** (verified), optional **encrypted storage + app lock**, export/import, clear data. |
| Not yet | **Real VTOPCC sync**: every module reports *Unavailable* until verified against a real session. |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/SECURITY.md](docs/SECURITY.md) and [docs/VTOPCC_VERIFICATION.md](docs/VTOPCC_VERIFICATION.md).

## Run it

Requires Node 20+.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest: calculator, GPA, sync engine, insights, app tests
npm run build      # type-check + production build into dist/
npm run preview    # serve the build on http://localhost:4173
npm run e2e        # with preview running: offline + app-lock checks in headless Chrome (CHROME_PATH)
```

Offline mode needs a production build (`build` + `preview`); the service worker is not registered in `dev`.

Open the app and choose **Use sample data** to explore.

## Stack
React 19, Vite, TypeScript, Tailwind CSS 4, Lucide, Zustand, TanStack Query, Zod, Dexie (IndexedDB), Vitest + Testing Library. Chrome MV3 extension for the VTOPCC bridge.

## Attendance maths
A = attended, T = total, R = target (0.75 by default, configurable; **not** verified VIT policy).
- Percentage = A / T × 100
- Max consecutive misses (≥ target) = floor(A / R − T), clamped at 0
- Sessions to recover (< target) = ceil((R·T − A) / (1 − R))

Example: 36/40 at 75% → 90%, can miss 8.
