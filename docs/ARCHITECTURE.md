# VTOP Enhancer — Architecture

## 1. Integration decision: local-first PWA + MV3 extension bridge

A web app served from its own origin **cannot** read authenticated VTOPCC pages:

- **Same-origin policy / CORS.** `fetch('https://vtopcc.vit.ac.in/...')` from another origin is blocked unless VTOP sends permissive CORS headers, which it does not.
- **Cookie scope.** The VTOP session cookie belongs to `vtopcc.vit.ac.in`. A third-party page can neither read it nor (with modern SameSite defaults) reliably have it attached to cross-site requests.
- **Framing.** Embedding VTOP in an `<iframe>` and reading its DOM is blocked by the same-origin policy, and portals typically refuse framing anyway.
- **The only "pure web" workaround is a backend proxy that logs in for the student.** That means collecting the password and relaying CAPTCHA, which this project forbids.

So the app is a PWA that never talks to VTOP, and a small **Chrome MV3 extension** with `host_permissions: ["https://vtopcc.vit.ac.in/*"]` acts as the bridge:

```
Student ──logs in (incl. CAPTCHA)──► vtopcc.vit.ac.in tab (official page)
                                            │ extension reads academic pages only
                                            ▼
                         Extension service worker (parsers, rate limit, backoff)
                                            │ chrome.runtime.sendMessage (externally_connectable)
                                            ▼
             PWA: VtopccConnector → Sync engine → Zod validation → IndexedDB (on device)
```

Nothing leaves the device. There is no server.

**Limitations:** desktop Chrome/Edge/Brave only for live sync (mobile Chrome has no extensions). Mobile users can use the PWA offline with data imported from an export file made on desktop.

## 2. Connectors

| Connector | Status | Notes |
|---|---|---|
| `MockVtopConnector` | Working | Fictional, clearly labelled sample data. `meta.sourcePortal = "mock"`. |
| `ManualImportConnector` | Working | Imports a VTOP Enhancer export JSON. Calendar PDF / ICS planned. |
| `VtopccConnector` | Framework done | Talks to the extension. Every module reports *Unavailable* until its parser is verified. |

Switching source starts from an empty dataset, so sample records can never appear as real ones.

## 3. Sync engine (`src/services/sync/syncEngine.ts`)

- Modules run one at a time (spacing 400 ms for VTOPCC), retryable errors back off exponentially.
- Every record is validated with Zod; invalid ones are dropped and counted, duplicates collapse by `meta.recordId`.
- Per-module status: not synced, syncing, synced, partially synced, failed, requires reauthentication, unavailable.
- A failed module keeps its previous data. Session expiry stops the run and keeps everything.
- Change counting ignores timestamps, so re-syncing identical data reports 0 updates.

## 4. Data models (`src/types/models.ts`)

StudentProfile, Semester, Course, AttendanceSummary, AttendanceRecord, TimetableEntry, CalendarEvent, Assessment, Exam, Assignment, Grade, AppNotification, SyncLog, UserSettings, PersonalReminder.

Every synced record carries `meta`: `sourcePortal`, `sourceModule`, `semesterId`, `syncedAt`, `verifiedAt`, `recordId`. Optional source fields are `nullable` so "not published" is distinct from a value. `AttendanceSummary` keeps the portal's own percentage separately from our calculation. `AttendanceRecord.rawStatus` preserves the source text.

## 5. Calculations

- Attendance: see `src/services/attendance/calculator.ts` (formulas in the file header). Brute-force tested across 0–60 sessions and four targets.
- Overall attendance is shown as a **weighted** figure (Σattended/Σtotal), with the simple course average shown separately and labelled.
- GPA/CGPA: credit-weighted with an **assumed** grade-point scale, labelled as such. Predicted/manual grades are flagged.
- Notifications are derived with deterministic IDs, so syncing again never duplicates them.

## 6. Storage

Zustand slices persisted as JSON documents in IndexedDB (Dexie `kv` table), memory fallback when IndexedDB is unavailable. Stores hydrate only after the storage bootstrap decides whether the app is locked. With the app lock on, every document is AES-GCM encrypted (see SECURITY.md). Per-sync attendance snapshots and the latest change set are kept for history and "changed since last sync" views. A hand-written service worker precaches the built app shell (`build/serviceWorkerPlugin.ts`).

## 7. Project structure

```
src/
  app/            App root, routes, nav config
  components/     common (UI kit, connect panel, reminder form), layout (shell)
  pages/          one file per section
  hooks/          useNow, useOnline, useAcademic, useSyncAction
  stores/         Zustand: data, settings
  services/
    vtop/         connector interface + mock / import / vtopcc
    sync/         sync engine
    attendance/   calculator
    gpa/          GPA/CGPA
    data/         export
    insights.ts   pure derivations (schedule, upcoming, notifications)
  database/       Dexie
  data/mock/      sample dataset generator
  types/          Zod models
  utils/          dates, formatting
extension/        MV3 connector (src/ → dist/ via npm run build:extension)
tests/            Vitest unit + integration tests
docs/             this file, SECURITY.md, VTOPCC_VERIFICATION.md
```

## 8. Phase status

| Phase | Status |
|---|---|
| 1 Foundation | Done: shell, all ten sections, sample data, design system |
| 2 Academic intelligence | Done: calculators, analytics, change detection, attendance trends, semester switching |
| 3 Local-first | Done: IndexedDB, service worker (offline verified by e2e), export/import, clear data, Web Crypto encryption + app lock |
| 4 VTOPCC integration | Framework done (bridge, content script, queue, session classifier, parser registry, fixture harness). Parsers need a real authorized session: see VTOPCC_VERIFICATION.md |
| 5 Release | Not started |
