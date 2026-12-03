import {
  attendancePercentage,
  calculateAttendance,
  maxMisses,
  overallAttendance,
  sessionsToRecover,
  attendanceInsight,
} from '@/services/attendance/calculator';

describe('attendance calculator', () => {
  it('36/40 at 75%: 90%, can miss 8', () => {
    const r = calculateAttendance({ attended: 36, total: 40, target: 0.75 });
    expect(r.percentage).toBe(90);
    expect(r.maxMisses).toBe(8);
    expect(r.sessionsToRecover).toBe(0);
    expect(r.standing).toBe('safe');
    // verify the boundary: missing 8 keeps us at exactly 75%, missing 9 drops below
    expect(36 / 48).toBe(0.75);
    expect(36 / 49).toBeLessThan(0.75);
  });

  it('30/40 at 75%: exactly at target, zero misses, critical', () => {
    const r = calculateAttendance({ attended: 30, total: 40, target: 0.75 });
    expect(r.percentage).toBe(75);
    expect(r.maxMisses).toBe(0);
    expect(r.sessionsToRecover).toBe(0);
    expect(r.standing).toBe('critical');
  });

  it('below target: recovery count is the smallest n reaching target', () => {
    const r = calculateAttendance({ attended: 25, total: 40, target: 0.75 });
    expect(r.standing).toBe('below-target');
    expect(r.maxMisses).toBe(0);
    // (0.75*40 - 25) / 0.25 = 20
    expect(r.sessionsToRecover).toBe(20);
    expect((25 + 20) / (40 + 20)).toBeGreaterThanOrEqual(0.75);
    expect((25 + 19) / (40 + 19)).toBeLessThan(0.75);
  });

  it('recovery rounds up for non-integer results', () => {
    // (0.75*10 - 7) / 0.25 = 2
    expect(sessionsToRecover(7, 10, 0.75)).toBe(2);
    // (0.8*10 - 7) / 0.2 = 5
    expect(sessionsToRecover(7, 10, 0.8)).toBe(5);
    // (0.85*13 - 10) / 0.15 = 6.999… → 7
    const n = sessionsToRecover(10, 13, 0.85)!;
    expect((10 + n) / (13 + n)).toBeGreaterThanOrEqual(0.85);
    expect((10 + n - 1) / (13 + n - 1)).toBeLessThan(0.85);
  });

  it('brute-force agrees with closed forms across many inputs and targets', () => {
    for (const target of [0.75, 0.8, 0.85, 0.9]) {
      for (let total = 1; total <= 60; total++) {
        for (let attended = 0; attended <= total; attended++) {
          const m = maxMisses(attended, total, target);
          let bm = 0;
          while (attended / (total + bm + 1) >= target - 1e-12) bm++;
          if (attended / total < target - 1e-12) bm = 0;
          expect(m).toBe(bm);

          const rec = sessionsToRecover(attended, total, target)!;
          let br = 0;
          while ((attended + br) / (total + br) < target - 1e-12) br++;
          expect(rec).toBe(br);
        }
      }
    }
  });

  it('zero total sessions is no-data, not an error', () => {
    const r = calculateAttendance({ attended: 0, total: 0, target: 0.75 });
    expect(r.standing).toBe('no-data');
    expect(r.percentage).toBeNull();
    expect(r.maxMisses).toBe(0);
    expect(attendancePercentage(0, 0)).toBeNull();
  });

  it.each([
    [{ attended: 41, total: 40, target: 0.75 }],
    [{ attended: -1, total: 40, target: 0.75 }],
    [{ attended: 3.5, total: 40, target: 0.75 }],
    [{ attended: Number.NaN, total: 40, target: 0.75 }],
    [{ attended: 30, total: 40, target: 0 }],
    [{ attended: 30, total: 40, target: 1.2 }],
    [{ attended: 30, total: 40, target: 0.75, safetyBuffer: -1 }],
  ])('invalid input %j is rejected with a message', (input) => {
    const r = calculateAttendance(input);
    expect(r.standing).toBe('invalid');
    expect(r.error).toBeTruthy();
    expect(r.maxMisses).toBe(0);
  });

  it('different targets change the allowance', () => {
    expect(maxMisses(36, 40, 0.75)).toBe(8);
    expect(maxMisses(36, 40, 0.8)).toBe(5);
    expect(maxMisses(36, 40, 0.85)).toBe(2);
    expect(maxMisses(36, 40, 0.9)).toBe(0);
    expect(calculateAttendance({ attended: 36, total: 40, target: 0.9 }).standing).toBe('critical');
  });

  it('never returns a negative skip allowance', () => {
    expect(maxMisses(10, 40, 0.75)).toBe(0);
  });

  it('100% target with an absence is unreachable', () => {
    expect(sessionsToRecover(39, 40, 1)).toBeNull();
    expect(sessionsToRecover(40, 40, 1)).toBe(0);
  });

  it('safety buffer reduces only the conservative figure', () => {
    const r = calculateAttendance({ attended: 36, total: 40, target: 0.75, safetyBuffer: 3 });
    expect(r.maxMisses).toBe(8);
    expect(r.conservativeMisses).toBe(5);
    const tight = calculateAttendance({ attended: 36, total: 40, target: 0.75, safetyBuffer: 10 });
    expect(tight.conservativeMisses).toBe(0);
  });

  it('insight text reflects the standing', () => {
    expect(attendanceInsight(calculateAttendance({ attended: 36, total: 40, target: 0.75 }), 75)).toMatch(/miss up to 8/);
    expect(attendanceInsight(calculateAttendance({ attended: 25, total: 40, target: 0.75 }), 75)).toMatch(/next 20 sessions/);
    expect(attendanceInsight(calculateAttendance({ attended: 30, total: 40, target: 0.75 }), 75)).toMatch(/Avoid missing/);
  });
});

describe('overall attendance', () => {
  it('distinguishes weighted percentage from simple average', () => {
    const o = overallAttendance([
      { attended: 9, total: 10 }, // 90%
      { attended: 30, total: 50 }, // 60%
    ]);
    expect(o.weightedPercentage).toBeCloseTo(65);
    expect(o.simpleAverage).toBeCloseTo(75);
    expect(o.courseCount).toBe(2);
  });

  it('ignores invalid and empty rows', () => {
    const o = overallAttendance([
      { attended: 0, total: 0 },
      { attended: 50, total: 40 },
      { attended: 8, total: 10 },
    ]);
    expect(o.coursesWithData).toBe(1);
    expect(o.weightedPercentage).toBe(80);
  });

  it('returns null when nothing is usable', () => {
    expect(overallAttendance([]).weightedPercentage).toBeNull();
  });
});
