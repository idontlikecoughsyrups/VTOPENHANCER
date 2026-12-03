import { computeGpa } from '@/services/gpa/gpa';

describe('GPA', () => {
  it('computes a credit-weighted GPA', () => {
    const r = computeGpa([
      { courseCode: 'X1', credits: 4, grade: 'S', origin: 'actual' },
      { courseCode: 'X2', credits: 2, grade: 'B', origin: 'actual' },
    ]);
    expect(r.gpa).toBeCloseTo((40 + 16) / 6, 2);
    expect(r.includesHypothetical).toBe(false);
  });
  it('excludes unknown grades and flags hypothetical ones', () => {
    const r = computeGpa([
      { courseCode: 'X1', credits: 3, grade: 'A', origin: 'manual' },
      { courseCode: 'X2', credits: 2, grade: 'P', origin: 'actual' },
    ]);
    expect(r.gpa).toBe(9);
    expect(r.excludedCredits).toBe(2);
    expect(r.includesHypothetical).toBe(true);
  });
  it('returns null with no gradable credits', () => {
    expect(computeGpa([]).gpa).toBeNull();
  });
});
