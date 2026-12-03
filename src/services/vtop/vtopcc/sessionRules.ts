/**
 * Decide whether a portal response means "logged in", "logged out / expired" or "unknown"
 * WITHOUT reading any credential field. We look only at the final URL after redirects and at
 * marker text configured below.
 *
 * STATUS: unverified. The patterns are empty until confirmed against real responses, so the
 * classifier answers "unknown" rather than guessing. Fill them in during Phase 4.
 */
export interface SessionRules {
  verified: boolean;
  /** Final URLs (after redirects) that mean the student is not logged in. */
  loginUrlPatterns: RegExp[];
  /** Plain-text markers on a page that only appear when logged out / session expired. */
  loggedOutMarkers: string[];
  /** Plain-text markers that only appear when logged in. */
  loggedInMarkers: string[];
}

export const VTOPCC_SESSION_RULES: SessionRules = {
  verified: false,
  loginUrlPatterns: [],
  loggedOutMarkers: [],
  loggedInMarkers: [],
};

export type PageSession = 'authenticated' | 'logged-out' | 'unknown';

export function classifyResponse(finalUrl: string, bodyText: string, rules: SessionRules = VTOPCC_SESSION_RULES): PageSession {
  if (rules.loginUrlPatterns.some((p) => p.test(finalUrl))) return 'logged-out';
  if (rules.loggedOutMarkers.some((m) => bodyText.includes(m))) return 'logged-out';
  if (rules.loggedInMarkers.some((m) => bodyText.includes(m))) return 'authenticated';
  return 'unknown';
}
