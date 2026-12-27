import { addDays, addMonths, capital, daysBetween, fmtDate, fmtMoney, isArabic, plural } from '../src/lib/format';

test('days and months are added across the end of a year', () => {
  expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  expect(addMonths('2026-12', 1)).toBe('2027-01');
  expect(addMonths('2026-01', -1)).toBe('2025-12');
  expect(daysBetween('2026-12-25', '2026-12-30')).toBe(5);
});
test('a date is shown as written, whatever the time zone', () => expect(fmtDate('2026-12-25')).toBe('25 Dec 2026'));
test('money and counts', () => {
  expect(fmtMoney('166000.00')).toBe('PKR 166,000');
  expect(plural(1, 'day')).toBe('1 day');
  expect(plural(6, 'day')).toBe('6 days');
});
test('text', () => {
  expect(capital('video')).toBe('Video');
  expect(isArabic('جيد')).toBe(true);
  expect(isArabic('Jayyid')).toBe(false);
});
