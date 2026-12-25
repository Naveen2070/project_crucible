import { describe, it, expect } from 'vitest';
import {
  addDays,
  addMonths,
  addYears,
  clampDate,
  endOfWeek,
  formatDayLabel,
  formatMonthTitle,
  getMonthGrid,
  getWeekdayLabels,
  isDateDisabled,
  isSameDay,
  moveFocusDate,
  startOfWeek,
} from '../../../templates/shared/utils/calendar';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);
const ymd = (x: Date | null) => (x ? `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}` : null);

describe('date arithmetic', () => {
  it('addDays crosses month and year ends', () => {
    expect(ymd(addDays(d(2026, 12, 31), 1))).toBe('2027-1-1');
    expect(ymd(addDays(d(2026, 3, 1), -1))).toBe('2026-2-28');
  });
  it('addDays is not thrown by DST changes', () => {
    expect(ymd(addDays(d(2026, 3, 28), 1))).toBe('2026-3-29');
    expect(ymd(addDays(d(2026, 10, 24), 1))).toBe('2026-10-25');
    expect(ymd(addDays(d(2026, 10, 25), 1))).toBe('2026-10-26');
  });
  it('addMonths clamps the day', () => {
    expect(ymd(addMonths(d(2026, 1, 31), 1))).toBe('2026-2-28');
    expect(ymd(addMonths(d(2028, 1, 31), 1))).toBe('2028-2-29');
    expect(ymd(addMonths(d(2026, 12, 15), 1))).toBe('2027-1-15');
    expect(ymd(addMonths(d(2026, 1, 15), -1))).toBe('2025-12-15');
  });
  it('addYears handles Feb 29', () => {
    expect(ymd(addYears(d(2028, 2, 29), 1))).toBe('2029-2-28');
  });
  it('does not mutate its input', () => {
    const x = d(2026, 5, 5);
    addDays(x, 3);
    addMonths(x, 3);
    expect(ymd(x)).toBe('2026-5-5');
  });
});

describe('weeks and grid', () => {
  it('startOfWeek/endOfWeek honour weekStartsOn', () => {
    const wed = d(2026, 12, 23); // a Wednesday
    expect(ymd(startOfWeek(wed, 0))).toBe('2026-12-20');
    expect(ymd(startOfWeek(wed, 1))).toBe('2026-12-21');
    expect(ymd(endOfWeek(wed, 1))).toBe('2026-12-27');
    expect(ymd(startOfWeek(d(2026, 12, 20), 1))).toBe('2026-12-14'); // Sunday belongs to the Monday-start week before
  });
  it('builds six weeks of seven days, starting on the right weekday', () => {
    const grid = getMonthGrid(d(2026, 12, 10), 1);
    expect(grid).toHaveLength(6);
    expect(grid.every((w) => w.length === 7)).toBe(true);
    expect(grid[0][0].getDay()).toBe(1);
    expect(ymd(grid[0][0])).toBe('2026-11-30');
    expect(grid.flat().some((x) => isSameDay(x, d(2026, 12, 31)))).toBe(true);
  });
  it('February in a month that starts on the first column still has six rows', () => {
    const grid = getMonthGrid(d(2026, 2, 1), 0);
    expect(ymd(grid[0][0])).toBe('2026-2-1');
    expect(grid).toHaveLength(6);
  });
});

describe('constraints', () => {
  const c = { min: d(2026, 12, 10), max: d(2026, 12, 20), isDisabled: (x: Date) => x.getDay() === 0 };
  it('min, max and predicate disable days', () => {
    expect(isDateDisabled(d(2026, 12, 9), c)).toBe(true);
    expect(isDateDisabled(d(2026, 12, 21), c)).toBe(true);
    expect(isDateDisabled(d(2026, 12, 13), c)).toBe(true); // a Sunday
    expect(isDateDisabled(d(2026, 12, 14), c)).toBe(false);
  });
  it('clampDate pulls dates into range', () => {
    expect(ymd(clampDate(d(2026, 1, 1), c))).toBe('2026-12-10');
    expect(ymd(clampDate(d(2027, 1, 1), c))).toBe('2026-12-20');
  });
  it('ignores time of day when comparing', () => {
    expect(isDateDisabled(new Date(2026, 11, 19, 23, 59), { max: d(2026, 12, 19) })).toBe(false);
  });
});

describe('moveFocusDate', () => {
  const from = d(2026, 12, 23); // Wednesday
  it('arrows move by day and week', () => {
    expect(ymd(moveFocusDate(from, 'ArrowRight'))).toBe('2026-12-24');
    expect(ymd(moveFocusDate(from, 'ArrowLeft'))).toBe('2026-12-22');
    expect(ymd(moveFocusDate(from, 'ArrowDown'))).toBe('2026-12-30');
    expect(ymd(moveFocusDate(from, 'ArrowUp'))).toBe('2026-12-16');
  });
  it('Home/End go to the ends of the week', () => {
    expect(ymd(moveFocusDate(from, 'Home'))).toBe('2026-12-20');
    expect(ymd(moveFocusDate(from, 'End'))).toBe('2026-12-26');
    expect(ymd(moveFocusDate(from, 'Home', { weekStartsOn: 1 }))).toBe('2026-12-21');
    expect(ymd(moveFocusDate(from, 'End', { weekStartsOn: 1 }))).toBe('2026-12-27');
  });
  it('PageUp/PageDown move a month, with shift a year', () => {
    expect(ymd(moveFocusDate(d(2026, 1, 31), 'PageDown'))).toBe('2026-2-28');
    expect(ymd(moveFocusDate(from, 'PageUp'))).toBe('2026-11-23');
    expect(ymd(moveFocusDate(from, 'PageDown', { shift: true }))).toBe('2027-12-23');
  });
  it('returns null for other keys', () => {
    expect(moveFocusDate(from, 'Enter')).toBeNull();
    expect(moveFocusDate(from, 'a')).toBeNull();
  });
  it('skips disabled days in the direction of travel', () => {
    const isDisabled = (x: Date) => [24, 25].includes(x.getDate());
    expect(ymd(moveFocusDate(from, 'ArrowRight', { isDisabled }))).toBe('2026-12-26');
    expect(ymd(moveFocusDate(d(2026, 12, 26), 'ArrowLeft', { isDisabled }))).toBe('2026-12-23');
  });
  it('stays put when nothing in range is enabled', () => {
    const max = d(2026, 12, 23);
    expect(ymd(moveFocusDate(from, 'ArrowRight', { max }))).toBe('2026-12-23');
    const min = d(2026, 12, 23);
    expect(ymd(moveFocusDate(from, 'ArrowLeft', { min }))).toBe('2026-12-23');
  });
  it('a month jump past max lands on max', () => {
    expect(ymd(moveFocusDate(from, 'PageDown', { max: d(2027, 1, 10) }))).toBe('2027-1-10');
  });
});

describe('labels', () => {
  it('weekday labels rotate with weekStartsOn', () => {
    const sun = getWeekdayLabels('en-US', 0);
    const mon = getWeekdayLabels('en-US', 1);
    expect(sun[0].long).toBe('Sunday');
    expect(mon[0].long).toBe('Monday');
    expect(mon[6].long).toBe('Sunday');
    expect(mon[0].short.length).toBeLessThanOrEqual(4);
  });
  it('formats titles and full day names', () => {
    expect(formatMonthTitle(d(2026, 12, 1), 'en-US')).toBe('December 2026');
    expect(formatDayLabel(d(2026, 12, 25), 'en-US')).toBe('Friday, December 25, 2026');
  });
});
