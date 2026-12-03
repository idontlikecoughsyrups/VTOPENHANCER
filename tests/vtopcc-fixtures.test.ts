/**
 * Runs every VERIFIED VTOPCC parser against its anonymized fixture.
 * A parser may only be marked verified once its fixture and expected output exist.
 */
import { existsSync, readFileSync } from 'node:fs';
import { PARSERS } from '@/services/vtop/vtopcc/parsers';
import type { ModuleParser } from '@/services/vtop/vtopcc/parsers/types';

const dir = new URL('./fixtures/vtopcc/', import.meta.url);
const parsers = Object.values(PARSERS) as ModuleParser[];
const verified = parsers.filter((p) => p.verified);

describe('VTOPCC fixtures', () => {
  it('lists modules still awaiting verification', () => {
    const pending = parsers.filter((p) => !p.verified).map((p) => p.module);
    // Informational: shows up in verbose output.
    expect(pending.length + verified.length).toBe(parsers.length);
  });

  for (const p of verified) {
    it(`${p.module}: parses its fixture into the expected records`, () => {
      const htmlFile = new URL(`${p.module}.html`, dir);
      const expFile = new URL(`${p.module}.expected.json`, dir);
      expect(existsSync(htmlFile), `missing fixture ${p.module}.html`).toBe(true);
      expect(existsSync(expFile), `missing ${p.module}.expected.json`).toBe(true);
      const doc = new DOMParser().parseFromString(readFileSync(htmlFile, 'utf8'), 'text/html');
      const at = '2026-01-01T00:00:00.000Z';
      const out = p.parse(doc, { semesterId: 'FIXTURE', syncedAt: at, meta: (recordId) => ({ sourcePortal: 'vtopcc', sourceModule: p.module, semesterId: 'FIXTURE', syncedAt: at, verifiedAt: at, recordId }) });
      expect(out).toEqual(JSON.parse(readFileSync(expFile, 'utf8')));
    });
  }
});
