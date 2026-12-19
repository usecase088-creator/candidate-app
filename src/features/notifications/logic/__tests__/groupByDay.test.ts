import { groupByDay } from '../groupByDay';

const at = (id: string, createdAt: string) => ({ id, createdAt });
const NOW = new Date(2026, 11, 20, 15, 0);

describe('groupByDay (D36 item 23)', () => {
  it('puts today first under Today, the rest under Earlier, keeping the order', () => {
    const rows = groupByDay(
      [
        at('a', new Date(2026, 11, 20, 14, 0).toISOString()),
        at('b', new Date(2026, 11, 20, 0, 5).toISOString()),
        at('c', new Date(2026, 11, 19, 23, 59).toISOString()),
      ],
      NOW,
    );
    expect(rows.map((r) => (r.kind === 'group' ? `#${r.group}` : r.item.id))).toEqual([
      '#today',
      'a',
      'b',
      '#earlier',
      'c',
    ]);
  });

  it('leaves out a heading with nothing under it', () => {
    expect(groupByDay([at('c', new Date(2026, 0, 1).toISOString())], NOW).map((r) => r.kind)).toEqual([
      'group',
      'item',
    ]);
    expect(groupByDay([], NOW)).toEqual([]);
  });

  it('an unreadable date counts as Earlier', () => {
    const rows = groupByDay([at('x', 'not a date')], NOW);
    expect(rows[0]).toEqual({ kind: 'group', group: 'earlier' });
  });
});
