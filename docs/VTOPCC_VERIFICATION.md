# Phase 4 — VTOPCC verification checklist

Nothing below is implemented. Each module stays **Unavailable** in the app until a parser is written and verified against pages captured from the developer's *own* logged-in session. Add a module to `VERIFIED_MODULES` in `src/services/vtop/vtopccConnector.ts` only after that.

For each module, record: the page reached by normal navigation, how the request is made (form POST with CSRF token? AJAX?), semester selector behaviour, the HTML structure parsed, and an anonymized fixture under `tests/fixtures/vtopcc/` for parser tests.

| Module | Questions to answer |
|---|---|
| Session detection | How to tell logged-in vs. login page vs. expired without touching credentials? Redirect target? |
| Profile | Which fields are shown? Keep only what the app needs. |
| Semesters | Where is the semester list, and how are IDs formatted? |
| Courses | Course code, title, type (TH/LO/ETH/ELA…), credits, slot, venue, faculty, class number. |
| Attendance summary | Attended/total per course; does the portal round the percentage (e.g. ceiling)? How is OD shown and counted? |
| Attendance detail | Day-wise status values and their exact text (Present / Absent / OD / …). |
| Timetable | Slot grid vs. list; slot → time mapping source. |
| Academic calendar | Is it a page, an image or a PDF? If PDF, use import. |
| Marks | Component names, max marks, weightage, weighted marks. |
| Grades / CGPA | Grade history page, credits, the portal's own CGPA (always preferred over ours). |
| Exam schedule | CAT/FAT schedule, venue, seat, reporting time. |
| Digital assignments | Due dates, upload status (only "submitted" when the portal says so). |

## Testing the real integration
1. Load the extension unpacked (see `extension/README.md`) and run the app with `VITE_VTOP_EXTENSION_ID`.
2. Log in to VTOPCC yourself in the same browser.
3. Press **Sync**. Check the per-module status list in Settings: verified modules should be *Synced*, the rest *Unavailable*.
4. Log out of VTOP and sync again: expect *Log in again*, with previous data intact.
