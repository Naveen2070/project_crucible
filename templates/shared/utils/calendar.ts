/**
 * Date maths and keyboard navigation for calendar grids. Dates are local, midnight-based, and
 * never mutated; month/day arithmetic goes through the Date setters so DST changes don't shift a day.
 */
export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday

export interface DateConstraints {
  min?: Date | null;
  max?: Date | null;
  isDisabled?: (date: Date) => boolean;
}

export const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const addDays = (d: Date, n: number): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Adds months, keeping the day when possible and otherwise landing on the last day (Jan 31 + 1 = Feb 28). */
export function addMonths(d: Date, n: number): Date {
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), lastDay));
}

export const addYears = (d: Date, n: number): Date => addMonths(d, n * 12);

export const startOfMonth = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), 1);

export const isSameDay = (a: Date | null | undefined, b: Date | null | undefined): boolean =>
  !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const isSameMonth = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

export function startOfWeek(d: Date, weekStartsOn: WeekStart = 0): Date {
  const diff = (d.getDay() - weekStartsOn + 7) % 7;
  return addDays(startOfDay(d), -diff);
}

export const endOfWeek = (d: Date, weekStartsOn: WeekStart = 0): Date => addDays(startOfWeek(d, weekStartsOn), 6);

export function isDateDisabled(d: Date, c: DateConstraints = {}): boolean {
  const day = startOfDay(d).getTime();
  if (c.min && day < startOfDay(c.min).getTime()) return true;
  if (c.max && day > startOfDay(c.max).getTime()) return true;
  return !!c.isDisabled?.(d);
}

export function clampDate(d: Date, c: DateConstraints = {}): Date {
  const day = startOfDay(d);
  if (c.min && day.getTime() < startOfDay(c.min).getTime()) return startOfDay(c.min);
  if (c.max && day.getTime() > startOfDay(c.max).getTime()) return startOfDay(c.max);
  return day;
}

/** Always six weeks, so the grid keeps its height when you move between months. */
export function getMonthGrid(month: Date, weekStartsOn: WeekStart = 0): Date[][] {
  const first = startOfWeek(startOfMonth(month), weekStartsOn);
  return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)));
}

export interface WeekdayLabel {
  short: string;
  long: string;
}

export function getWeekdayLabels(locale: string | undefined, weekStartsOn: WeekStart = 0): WeekdayLabel[] {
  const short = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const long = new Intl.DateTimeFormat(locale, { weekday: 'long' });
  // 2023-01-01 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(2023, 0, 1 + ((weekStartsOn + i) % 7));
    return { short: short.format(d), long: long.format(d) };
  });
}

export const formatMonthTitle = (d: Date, locale?: string): string =>
  new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(d);

/** Full spoken form for a day button, e.g. "Friday, December 25, 2026". */
export const formatDayLabel = (d: Date, locale?: string): string =>
  new Intl.DateTimeFormat(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(d);

/**
 * The date a key press moves focus to (WAI-ARIA date grid pattern), or null for other keys.
 * Disabled targets are skipped in the direction of travel; if none is reachable the date stays put.
 */
export function moveFocusDate(
  from: Date,
  key: string,
  options: { weekStartsOn?: WeekStart; shift?: boolean } & DateConstraints = {},
): Date | null {
  const weekStartsOn = options.weekStartsOn ?? 0;
  let step: (d: Date) => Date;
  switch (key) {
    case 'ArrowLeft':
      step = (d) => addDays(d, -1);
      break;
    case 'ArrowRight':
      step = (d) => addDays(d, 1);
      break;
    case 'ArrowUp':
      step = (d) => addDays(d, -7);
      break;
    case 'ArrowDown':
      step = (d) => addDays(d, 7);
      break;
    case 'PageUp':
      step = (d) => (options.shift ? addYears(d, -1) : addMonths(d, -1));
      break;
    case 'PageDown':
      step = (d) => (options.shift ? addYears(d, 1) : addMonths(d, 1));
      break;
    case 'Home':
      return firstEnabled(startOfWeek(from, weekStartsOn), 1, from, options, 6);
    case 'End':
      return firstEnabled(endOfWeek(from, weekStartsOn), -1, from, options, 6);
    default:
      return null;
  }
  const direction = key === 'ArrowLeft' || key === 'ArrowUp' || key === 'PageUp' ? -1 : 1;
  const target = step(startOfDay(from));
  return firstEnabled(target, direction, from, options, 60, step);
}

function firstEnabled(
  start: Date,
  direction: 1 | -1,
  fallback: Date,
  c: DateConstraints,
  tries: number,
  step: (d: Date) => Date = (d) => addDays(d, direction),
): Date {
  let candidate = start;
  for (let i = 0; i < tries; i++) {
    const beyond =
      (c.min && startOfDay(candidate) < startOfDay(c.min) && direction === -1) ||
      (c.max && startOfDay(candidate) > startOfDay(c.max) && direction === 1);
    if (beyond) break;
    if (!isDateDisabled(candidate, c)) return candidate;
    candidate = step(candidate);
  }
  // Month/year jumps that overshoot min/max land on the nearest allowed day instead.
  const clamped = clampDate(start, c);
  return isDateDisabled(clamped, c) ? startOfDay(fallback) : clamped;
}
