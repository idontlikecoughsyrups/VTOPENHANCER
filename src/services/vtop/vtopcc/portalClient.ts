/**
 * Runs inside the content script on a https://vtopcc.vit.ac.in tab, so requests are
 * same-origin and carry the student's own session exactly as their clicks would.
 *
 * It never reads the login form, password inputs or CAPTCHA. The only page value it may
 * read is a CSRF token, via an optional selector set during Phase 4, and only to repeat a
 * request the student could make by clicking.
 */
import type { RecordMeta, SyncModule } from '@/types/models';
import { PARSERS } from './parsers';
import type { ParseContext } from './parsers/types';
import { classifyResponse, VTOPCC_SESSION_RULES, type SessionRules } from './sessionRules';
import { RateLimitError, RequestQueue, SessionExpiredError, TransientError } from './requestQueue';
import type { BridgeResponse } from './protocol';

export const VTOPCC_ORIGIN = 'https://vtopcc.vit.ac.in';

export interface PortalClientDeps {
  fetch: typeof fetch;
  parseHtml: (html: string) => Document;
  /** Reads a CSRF token from the current page if a verified selector exists. */
  readCsrf: () => string | null;
  rules?: SessionRules;
  queue?: RequestQueue;
  now?: () => Date;
  /** Override for tests. */
  parsers?: typeof PARSERS;
}

export function createQueue() {
  return new RequestQueue({ minSpacingMs: 750, maxRequests: 40, retries: 2, backoffMs: 1500 });
}

export async function fetchModule(module: SyncModule, semesterId: string | null, deps: PortalClientDeps): Promise<BridgeResponse> {
  const parser = (deps.parsers ?? PARSERS)[module];
  if (!parser.verified) return { ok: false, code: 'UNSUPPORTED', error: `Module "${module}" is not verified yet.` };
  const req = parser.request({ semesterId, csrf: deps.readCsrf() });
  if (!req || !req.path.startsWith('/')) return { ok: false, code: 'UNSUPPORTED', error: `No verified route for "${module}".` };

  const queue = deps.queue ?? createQueue();
  const rules = deps.rules ?? VTOPCC_SESSION_RULES;
  try {
    const html = await queue.run(async () => {
      let res: Response;
      try {
        res = await deps.fetch(VTOPCC_ORIGIN + req.path, {
          method: req.method,
          credentials: 'same-origin',
          redirect: 'follow',
          headers: req.form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : undefined,
          body: req.form ? new URLSearchParams(req.form).toString() : undefined,
        });
      } catch {
        throw new TransientError('Network error talking to VTOP.');
      }
      if (res.status === 429 || res.status >= 500) throw new TransientError(`VTOP returned ${res.status}.`);
      const body = await res.text();
      if (res.status === 401 || res.status === 403 || classifyResponse(res.url, body, rules) === 'logged-out') throw new SessionExpiredError('Session expired.');
      if (!res.ok) throw new Error(`VTOP returned ${res.status}.`);
      return body;
    });
    const now = (deps.now ?? (() => new Date()))().toISOString();
    const ctx: ParseContext = {
      semesterId,
      syncedAt: now,
      meta: (recordId): RecordMeta => ({ sourcePortal: 'vtopcc', sourceModule: module, semesterId: semesterId ?? 'unknown', syncedAt: now, verifiedAt: now, recordId }),
    };
    let records: unknown[];
    try {
      records = parser.parse(deps.parseHtml(html), ctx);
    } catch (e) {
      return { ok: false, code: 'PORTAL_CHANGED', error: `Could not read the ${module} page: ${e instanceof Error ? e.message : e}` };
    }
    return { ok: true, records };
  } catch (e) {
    if (e instanceof SessionExpiredError) return { ok: false, code: 'REAUTH', error: 'Your VTOP session has expired. Log in again on VTOP.' };
    if (e instanceof RateLimitError) return { ok: false, code: 'RATE_LIMITED', error: e.message };
    if (e instanceof TransientError) return { ok: false, code: 'NETWORK', error: e.message };
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
