/** Mask a registration number, keeping the batch prefix and last two characters. 22BCE1234 → 22BCE••34 */
export function maskRegNo(reg: string): string {
  const s = reg.trim();
  if (s.length <= 4) return '•'.repeat(s.length);
  const keepStart = Math.min(5, s.length - 4);
  return s.slice(0, keepStart) + '•'.repeat(s.length - keepStart - 2) + s.slice(-2);
}

export function pct(value: number | null, digits = 1): string {
  return value === null ? '—' : `${value.toFixed(digits)}%`;
}

export function plural(n: number, word: string, pluralWord = `${word}s`): string {
  return `${n} ${n === 1 ? word : pluralWord}`;
}
