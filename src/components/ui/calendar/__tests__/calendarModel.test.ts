import {
  addMonths,
  clampDate,
  initialMonth,
  isDisabled,
  monthGrid,
  monthInYear,
  monthOutOfRange,
  monthTitle,
  sameDay,
  toYmd,
  yearRange,
} from '../calendarModel';

describe('calendar model', () => {
  it('builds a Monday-first 42-cell grid with the right lead-in days', () => {
    // 1 December 2026 is a Tuesday: one lead-in day (Monday 30 November).
    const grid = monthGrid({ year: 2026, month: 11 });
    expect(grid).toHaveLength(42);
    expect(grid[0].ymd).toBe('2026-11-30');
    expect(grid[0].inMonth).toBe(false);
    expect(grid[1].ymd).toBe('2026-12-01');
    expect(grid[1].inMonth).toBe(true);
    expect(grid.filter((c) => c.inMonth)).toHaveLength(31);
    expect(grid[41].ymd).toBe('2027-01-10');
  });

  it('a month starting on Monday has no lead-in and February keeps 6 rows', () => {
    // 1 June 2026 is a Monday.
    expect(monthGrid({ year: 2026, month: 5 })[0].ymd).toBe('2026-06-01');
    expect(monthGrid({ year: 2027, month: 1 })).toHaveLength(42);
  });

  it('writes local days as YYYY-MM-DD without time-zone drift', () => {
    expect(toYmd(new Date(2021, 7, 1, 0, 30))).toBe('2021-08-01');
    expect(toYmd(new Date(2021, 11, 31, 23, 59))).toBe('2021-12-31');
  });

  it('steps months across year ends', () => {
    expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
    expect(monthTitle({ year: 2026, month: 11 })).toBe('December 2026');
  });

  it('disables days beyond the bounds by calendar day, ignoring the time part', () => {
    const max = new Date(2026, 11, 12, 9, 30);
    expect(isDisabled(new Date(2026, 11, 12, 23), undefined, max)).toBe(false);
    expect(isDisabled(new Date(2026, 11, 13, 0), undefined, max)).toBe(true);
    expect(isDisabled(new Date(2019, 0, 1), new Date(2020, 0, 1))).toBe(true);
    expect(clampDate(new Date(2030, 0, 5), undefined, max)).toEqual(new Date(2026, 11, 12));
    expect(clampDate(new Date(2010, 0, 5), new Date(2020, 0, 1))).toEqual(new Date(2020, 0, 1));
    expect(sameDay(new Date(2026, 0, 1, 5), new Date(2026, 0, 1, 20))).toBe(true);
    expect(sameDay(new Date(2026, 0, 1), null)).toBe(false);
  });

  it('knows when a whole month is out of range, so the arrows can stop there', () => {
    const max = new Date(2026, 11, 12);
    expect(monthOutOfRange({ year: 2027, month: 0 }, undefined, max)).toBe(true);
    expect(monthOutOfRange({ year: 2026, month: 11 }, undefined, max)).toBe(false);
    expect(monthOutOfRange({ year: 2019, month: 11 }, new Date(2020, 0, 1))).toBe(true);
  });

  it('offers decades of years when nothing bounds the picker, and only the bounded span otherwise', () => {
    const today = new Date(2026, 11, 18);
    const open = yearRange(undefined, undefined, today);
    expect(open[0]).toBe(1946);
    expect(open[open.length - 1]).toBe(2036);
    expect(yearRange(new Date(2020, 0, 1), new Date(2026, 11, 12), today)).toEqual([
      2020, 2021, 2022, 2023, 2024, 2025, 2026,
    ]);
    expect(yearRange(undefined, new Date(2026, 11, 12), today)[0]).toBe(1946);
  });

  it('opens on the selected month, clamped into the range, and keeps the month when a year is picked', () => {
    const max = new Date(2026, 11, 12);
    expect(initialMonth(new Date(2020, 0, 15), undefined, max)).toEqual({ year: 2020, month: 0 });
    expect(initialMonth(new Date(2030, 5, 1), undefined, max)).toEqual({ year: 2026, month: 11 });
    expect(monthInYear({ year: 2020, month: 5 }, 2024, undefined, max)).toEqual({ year: 2024, month: 5 });
    // The maximum is 12 Feb 2026: picking 2026 while on June falls back to February.
    expect(monthInYear({ year: 2020, month: 5 }, 2026, undefined, new Date(2026, 1, 12))).toEqual({
      year: 2026,
      month: 1,
    });
    expect(monthInYear({ year: 2025, month: 0 }, 2020, new Date(2020, 2, 1))).toEqual({
      year: 2020,
      month: 2,
    });
  });
});
