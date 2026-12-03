import type { RecordMeta, SyncModule } from '@/types/models';

export interface ParseContext {
  semesterId: string | null;
  syncedAt: string;
  /** Builds the standard metadata block for a record from this module. */
  meta: (recordId: string) => RecordMeta;
}

/** How to reach a page by the same route the student's own browser uses. */
export interface PortalRequest {
  method: 'GET' | 'POST';
  /** Path under https://vtopcc.vit.ac.in, e.g. "/vtop/...". Must come from a verified capture. */
  path: string;
  /** Form fields for POST. Tokens are read from the logged-in page at request time, never stored. */
  form?: Record<string, string>;
}

export interface ModuleParser {
  module: SyncModule;
  /**
   * False until the request and parse steps have been checked against pages captured from
   * a real, authorized session AND a fixture test exists. Unverified parsers are never run.
   */
  verified: boolean;
  /** What the developer still has to confirm. Shown in docs and test output. */
  todo: string;
  request(ctx: { semesterId: string | null; csrf: string | null }): PortalRequest | null;
  parse(doc: Document, ctx: ParseContext): unknown[];
}
