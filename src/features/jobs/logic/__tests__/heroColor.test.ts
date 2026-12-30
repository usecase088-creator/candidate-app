import { colors } from '@/theme/tokens';

import { clockStripColor, heroColorAt } from '../heroColor';

describe('heroColorAt', () => {
  it('is the first stop at the top, the last from its location down, and mixes in between', () => {
    expect(heroColorAt(0)).toBe('rgb(43, 102, 220)');
    expect(heroColorAt(-1)).toBe('rgb(43, 102, 220)');
    expect(heroColorAt(0.1)).toBe('rgb(36, 91, 208)');
    expect(heroColorAt(0.2)).toBe('rgb(29, 79, 196)');
    expect(heroColorAt(0.74)).toBe('rgb(5, 7, 13)');
    expect(heroColorAt(2)).toBe('rgb(5, 7, 13)');
  });
});

describe('clockStripColor (the strip behind the clock on Home)', () => {
  it('takes the hero colour under it, then the page colour once the hero is gone', () => {
    expect(clockStripColor(9, 47, 480)).toBe(heroColorAt(56 / 480));
    expect(clockStripColor(400, 47, 480)).toBe('rgb(5, 7, 13)');
    expect(clockStripColor(434, 47, 480)).toBe(colors.background);
  });
});
