// Two different files; the lint resolver maps both paths to the .android one, so it reports a duplicate.
// eslint-disable-next-line import/no-duplicates
import { cappedLineHeight as android } from '../lineHeight.android';
// eslint-disable-next-line import/no-duplicates
import { cappedLineHeight as other } from '../lineHeight';

// Round 3 review (x01): React Native on Android scales lineHeight by the full font scale but caps the font size at
// maxFontSizeMultiplier, so capped text looked double-spaced at font scale 2. Android pre-shrinks the line height.
describe('cappedLineHeight (Android)', () => {
  it('leaves the line height alone while the font scale is within the cap', () => {
    expect(android(16, 1.3, 1)).toBe(16);
    expect(android(16, 1.3, 1.3)).toBe(16);
    expect(android(16, 2, 2)).toBe(16);
  });

  it('above the cap, shrinks it so Android draws base x cap (here 16 x 1.3 = 20.8 after its x2)', () => {
    expect(android(16, 1.3, 2) * 2).toBeCloseTo(16 * 1.3);
    expect(android(20, 1.4, 2) * 2).toBeCloseTo(20 * 1.4);
  });

  it('a missing or bad font scale changes nothing', () => {
    expect(android(16, 1.3, 0)).toBe(16);
    expect(android(16, 1.3, Number.NaN)).toBe(16);
  });

  it('a cap of 0 means no cap in React Native: the line height stays', () => {
    expect(android(16, 0, 2)).toBe(16);
  });
});

describe('cappedLineHeight (iOS and web cap the line height themselves)', () => {
  it('returns the line height unchanged', () => {
    expect(other(16, 1.3, 2)).toBe(16);
  });
});
