import { maskRegNo } from '@/utils/format';
import { toISODate, parseISODate, weekdayOf } from '@/utils/date';

it('masks registration numbers', () => {
  expect(maskRegNo('22BCE1234')).toBe('22BCE••34');
  expect(maskRegNo('ABC')).toBe('•••');
});
it('round-trips local dates', () => {
  expect(toISODate(parseISODate('2026-12-03'))).toBe('2026-12-03');
  expect(weekdayOf(parseISODate('2026-12-03'))).toBe('THU');
});
