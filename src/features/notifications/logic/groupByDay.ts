/**
 * D36 item 23: the notifications list is grouped "Today" / "Earlier" (local day of createdAt). Returns flat rows,
 * a heading before each non-empty group, so one FlatList keeps pull to refresh and swipe. Input order is kept.
 */
export type DayGroup = 'today' | 'earlier';
export type DayRow<T> = { kind: 'group'; group: DayGroup } | { kind: 'item'; item: T };

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function groupByDay<T extends { createdAt: string }>(items: readonly T[], now: Date = new Date()): DayRow<T>[] {
  const today: T[] = [];
  const earlier: T[] = [];
  for (const item of items) {
    const when = new Date(item.createdAt);
    (!Number.isNaN(when.getTime()) && sameLocalDay(when, now) ? today : earlier).push(item);
  }
  const rows: DayRow<T>[] = [];
  if (today.length > 0) rows.push({ kind: 'group', group: 'today' }, ...today.map((item) => ({ kind: 'item' as const, item })));
  if (earlier.length > 0) {
    rows.push({ kind: 'group', group: 'earlier' }, ...earlier.map((item) => ({ kind: 'item' as const, item })));
  }
  return rows;
}
