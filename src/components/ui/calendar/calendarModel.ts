// The calendar's arithmetic, kept out of the component so it can be tested as plain functions. Days are local-time
// dates at midnight; the stored form is the website's YYYY-MM-DD (src/lib/dates.ts reads it back).

export const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** Years offered when no minimum / maximum date bounds the picker. */
export const YEARS_BACK = 80;
export const YEARS_AHEAD = 10;

export type MonthRef = { year: number; month: number };

export type DayCell = { date: Date; ymd: string; inMonth: boolean };

const pad = (n: number) => String(n).padStart(2, '0');

/** A day as the website stores it: YYYY-MM-DD, in local time, never shifted by the time zone. */
export function toYmd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** That calendar day at local midnight. */
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function sameDay(a: Date | null | undefined, b: Date | null | undefined): boolean {
  return (
    !!a &&
    !!b &&
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function addMonths({ year, month }: MonthRef, delta: number): MonthRef {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function monthTitle({ year, month }: MonthRef): string {
  return `${MONTHS[month]} ${year}`;
}

/** Monday-first, always 6 rows x 7 days (42 cells) so the sheet never changes height between months. */
export function monthGrid({ year, month }: MonthRef): DayCell[] {
  const first = new Date(year, month, 1);
  // getDay(): Sunday 0 .. Saturday 6; Monday-first offset.
  const lead = (first.getDay() + 6) % 7;
  const cells: DayCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const date = new Date(year, month, 1 - lead + i);
    cells.push({ date, ymd: toYmd(date), inMonth: date.getMonth() === month });
  }
  return cells;
}

/** Outside [min, max] by calendar day (the time part of the bounds is ignored). */
export function isDisabled(d: Date, min?: Date, max?: Date): boolean {
  const day = startOfDay(d).getTime();
  if (min && day < startOfDay(min).getTime()) return true;
  if (max && day > startOfDay(max).getTime()) return true;
  return false;
}

export function clampDate(d: Date, min?: Date, max?: Date): Date {
  if (min && startOfDay(d) < startOfDay(min)) return startOfDay(min);
  if (max && startOfDay(d) > startOfDay(max)) return startOfDay(max);
  return startOfDay(d);
}

/** Whether a whole month lies before the minimum or after the maximum (then its arrow is disabled). */
export function monthOutOfRange(ref: MonthRef, min?: Date, max?: Date): boolean {
  const firstDay = new Date(ref.year, ref.month, 1);
  const lastDay = new Date(ref.year, ref.month + 1, 0);
  if (min && lastDay < startOfDay(min)) return true;
  if (max && firstDay > startOfDay(max)) return true;
  return false;
}

/** The years the quick picker offers, oldest first, bounded by min / max when given. */
export function yearRange(min: Date | undefined, max: Date | undefined, today = new Date()): number[] {
  const from = min ? min.getFullYear() : today.getFullYear() - YEARS_BACK;
  const to = max ? max.getFullYear() : today.getFullYear() + YEARS_AHEAD;
  const years: number[] = [];
  for (let y = from; y <= Math.max(from, to); y += 1) years.push(y);
  return years;
}

/** The month shown first: the selected day's month, clamped so an out-of-range value still opens inside the range. */
export function initialMonth(value: Date, min?: Date, max?: Date): MonthRef {
  const d = clampDate(value, min, max);
  return { year: d.getFullYear(), month: d.getMonth() };
}

/** Moving to another year keeps the month, but clamps it into the range (a February 2026 maximum has no March). */
export function monthInYear(ref: MonthRef, year: number, min?: Date, max?: Date): MonthRef {
  let next: MonthRef = { year, month: ref.month };
  if (min && new Date(year, ref.month + 1, 0) < startOfDay(min)) next = { year, month: min.getMonth() };
  if (max && new Date(year, ref.month, 1) > startOfDay(max)) next = { year, month: max.getMonth() };
  return next;
}
