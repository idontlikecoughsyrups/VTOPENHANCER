# Phase 4 — VTOPCC integration: how to finish it

The framework is built and tested; what's left needs a real, authorized VTOPCC session, which only the student can provide. **Every module reports *Unavailable* until its parser is verified.**

## What exists

| Piece | File | Status |
|---|---|---|
| Bridge protocol | `src/services/vtop/vtopcc/protocol.ts` | Done |
| App-side connector | `src/services/vtop/vtopccConnector.ts` | Done; only asks for verified modules |
| Extension service worker | `extension/src/background.ts` | Done; routes app requests to the VTOP tab. Loaded in Chrome and answers PING/SESSION/FETCH |
| Content script | `extension/src/content.ts` | Done; same-origin requests from the student's own VTOP tab, messages only from our own service worker |
| Request queue | `src/services/vtop/vtopcc/requestQueue.ts` | Done; 1 at a time, ≥750 ms apart, backoff, 40-request cap, stops on expiry |
| Session classifier | `src/services/vtop/vtopcc/sessionRules.ts` | Logic done; **patterns empty** → answers "unknown" |
| Parsing helpers | `src/services/vtop/vtopcc/normalize.ts` | Done; course-type and status mappings marked ASSUMPTION |
| Parser registry | `src/services/vtop/vtopcc/parsers/index.ts` | 11 placeholders, all `verified: false` |
| Fixture harness | `tests/vtopcc-fixtures.test.ts`, `scripts/anonymize-fixture.mjs` | Done; no fixtures yet |

## Workflow per module

1. `npm run build:extension`, load `extension/` unpacked in Chrome (see `extension/README.md`), run the app with `VITE_VTOP_EXTENSION_ID=<id>`.
2. Log in to VTOPCC yourself. Navigate to the page normally. Note in DevTools → Network how it loads (GET/POST, path, form fields, CSRF token).
3. Save the response HTML, then `node scripts/anonymize-fixture.mjs page.html tests/fixtures/vtopcc/<module>.html` and **review it by hand**.
4. Implement `request()` and `parse()` in the module's parser using the `normalize.ts` helpers. Output must pass the Zod schema for that module.
5. Write `tests/fixtures/vtopcc/<module>.expected.json`; `npm test` must pass.
6. Set `verified: true`. Rebuild the app and extension; sync; check Settings → Sync details.

First do **session rules** (`sessionRules.ts`): find what an expired session looks like (redirect URL or page text) so syncs stop with "Log in again" instead of parsing a login page. If VTOP uses a CSRF token, set `CSRF_SELECTOR` in `content.ts`.

## Questions per module

| Module | Questions to answer |
|---|---|
| Session | Redirect target or text when logged out/expired. Never read the login form. |
| Profile | Which fields are shown? Keep only what the app needs. |
| Semesters | Where is the semester list; ID format. |
| Courses | Code, title, type code (TH/LO/ETH/ELA…), credits, slot, venue, faculty, class no. |
| Attendance summary | Attended/total per course; does the portal round the % (e.g. ceiling)? How is OD counted? |
| Attendance detail | Day-wise status wording (Present / Absent / OD / …). |
| Timetable | Slot grid vs list; slot → time mapping source. |
| Academic calendar | HTML, image or PDF? If PDF, use import. |
| Marks | Component names, max marks, weightage, weighted marks. |
| Grades / CGPA | Grade history, credits, portal's own CGPA (always preferred over ours). |
| Exam schedule | CAT/FAT schedule, venue, seat, reporting time. |
| Digital assignments | Due dates, upload status ("submitted" only when the portal says so). |

## Assumptions to confirm
- Extension-initiated requests from the content script are same-origin and carry the session like normal clicks. This is how browsers behave for content-script `fetch`, but confirm VTOP doesn't block it (e.g. by checking a page-specific header).
- `courseTypeFromCode` and `attendanceStatusFromText` mappings.

## Testing the real integration
1. Log in to VTOPCC in the same browser, keep the tab open.
2. Press **Sync**. Verified modules should be *Synced*, the rest *Unavailable*.
3. Log out of VTOP and sync again: expect *Log in again*, previous data intact.
