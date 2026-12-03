/**
 * Portal-agnostic helpers for turning VTOP-style HTML into typed values.
 * Generic on purpose: nothing here assumes a specific VTOPCC page layout.
 * Mappings marked ASSUMPTION must be confirmed against real pages before a parser
 * that uses them is marked verified.
 */
import type { AttendanceStatus, CourseType } from '@/types/models';

export const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

/** Read an HTML table into rows keyed by normalized header text. Ignores layout tables without <th>. */
export function tableToRows(table: HTMLTableElement): Record<string, string>[] {
  const headerRow = table.querySelector('thead tr') ?? [...table.querySelectorAll('tr')].find((r) => r.querySelector('th'));
  if (!headerRow) return [];
  const headers = [...headerRow.querySelectorAll('th,td')].map((c) => clean(c.textContent).toLowerCase());
  const rows: Record<string, string>[] = [];
  for (const tr of table.querySelectorAll('tr')) {
    if (tr === headerRow) continue;
    const cells = [...tr.querySelectorAll('td')];
    if (!cells.length) continue;
    const row: Record<string, string> = {};
    cells.forEach((c, i) => {
      if (headers[i]) row[headers[i]!] = clean(c.textContent);
    });
    rows.push(row);
  }
  return rows;
}

/** Find a column by any of several header spellings. */
export function pick(row: Record<string, string>, ...names: string[]): string | null {
  for (const n of names) {
    const k = Object.keys(row).find((h) => h === n.toLowerCase() || h.replace(/[^a-z0-9]/g, '') === n.toLowerCase().replace(/[^a-z0-9]/g, ''));
    if (k && row[k] !== '') return row[k]!;
  }
  return null;
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

/** Parse "03-Dec-2026", "03-12-2026", "03/12/2026" or "2026-12-03" to YYYY-MM-DD. Day-first for numeric forms. */
export function parsePortalDate(s: string | null): string | null {
  const v = clean(s);
  if (!v) return null;
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return iso(+m[1]!, +m[2]!, +m[3]!);
  m = v.match(/^(\d{1,2})[-/ ]([A-Za-z]{3,4})[-/ ](\d{4})$/);
  if (m) {
    const mon = MONTHS[m[2]!.toLowerCase()];
    return mon ? iso(+m[3]!, mon, +m[1]!) : null;
  }
  m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return iso(+m[3]!, +m[2]!, +m[1]!);
  return null;
}
function iso(y: number, mo: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Parse "08:00", "8:00 AM", "14:50" to HH:MM (24h). */
export function parseTime(s: string | null): string | null {
  const m = clean(s).match(/^(\d{1,2})[:.](\d{2})\s*(am|pm)?$/i);
  if (!m) return null;
  let h = +m[1]!;
  const min = +m[2]!;
  const ap = m[3]?.toLowerCase();
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function parseIntStrict(s: string | null): number | null {
  const v = clean(s);
  return /^\d+$/.test(v) ? Number(v) : null;
}

export function parseNumber(s: string | null): number | null {
  const v = clean(s);
  if (!/^-?\d+(\.\d+)?$/.test(v)) return null;
  return Number(v);
}

/** ASSUMPTION: commonly seen VTOP course-type codes. Unknown codes become "other", never guessed. */
export function courseTypeFromCode(code: string | null): CourseType {
  switch (clean(code).toUpperCase()) {
    case 'TH':
      return 'theory';
    case 'LO':
      return 'lab';
    case 'ETH':
      return 'embedded-theory';
    case 'ELA':
      return 'embedded-lab';
    case 'PJT':
    case 'EPJ':
      return 'project';
    default:
      return 'other';
  }
}

/**
 * ASSUMPTION: attendance status words. Anything not recognised maps to "unverified"
 * so it is never counted as an absence. The raw text is always kept by callers.
 */
export function attendanceStatusFromText(raw: string | null): AttendanceStatus {
  const v = clean(raw).toLowerCase();
  if (v === 'present' || v === 'p') return 'present';
  if (v === 'absent' || v === 'a') return 'absent';
  if (v === 'on duty' || v === 'onduty' || v === 'od') return 'on-duty';
  if (v === 'leave') return 'leave';
  if (v === 'holiday') return 'holiday';
  return 'unverified';
}

/** Remove the registration number shape from free text before it is ever logged. */
export function redact(s: string): string {
  return s.replace(/\b\d{2}[A-Z]{3}\d{4}\b/g, '[REG]');
}
