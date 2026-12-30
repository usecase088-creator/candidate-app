// The bottom tab bar must have room for its labels at large phone font sizes. React Navigation sizes the bar for the
// normal label (49 dp plus the bottom safe area), so a label that grows with the font ran past the bottom edge on the
// phone at font scale 2 (seen 2026-11-01: "Home" and "Search" cut in half). The labels grow at most TAB_LABEL_MAX_SCALE.
import { MIN_BOTTOM_ROOM, tabBarHeight, tabLabelScale, TAB_LABEL_MAX_SCALE } from '../tabBar';

describe('tabBarHeight', () => {
  it('is the library default (49 dp) plus the bottom safe area at the normal font size', () => {
    expect(tabBarHeight(1, 24)).toBe(73);
  });

  // Edge check 2026-12-30 (Realme, gesture bar hidden: the safe area is 0): the labels sat 3 dp from the glass.
  it('keeps a little room under the labels when the phone reports no bottom safe area', () => {
    expect(MIN_BOTTOM_ROOM).toBe(8);
    expect(tabBarHeight(1, 0)).toBe(49 + MIN_BOTTOM_ROOM);
    expect(tabBarHeight(1, 4)).toBe(49 + MIN_BOTTOM_ROOM);
  });

  it('grows with the font size, up to the largest the labels grow to', () => {
    const h = [1, 1.15, 1.3].map((s) => tabBarHeight(s, 0));
    expect(h[1]).toBeGreaterThan(h[0] as number);
    expect(h[2]).toBeGreaterThan(h[1] as number);
  });

  it('stops growing beyond the label cap (a phone at font scale 2 gets the same bar as 1.3)', () => {
    expect(tabBarHeight(2, 0)).toBe(tabBarHeight(TAB_LABEL_MAX_SCALE, 0));
    expect(tabBarHeight(3, 10)).toBe(tabBarHeight(TAB_LABEL_MAX_SCALE, 10));
  });

  it('never shrinks below the default (font scale under 1 is treated as 1)', () => {
    expect(tabBarHeight(0.8, 0)).toBe(tabBarHeight(1, 0));
  });

  it('adds the bottom safe area on top, whatever the font size', () => {
    expect(tabBarHeight(2, 40) - tabBarHeight(2, 10)).toBe(30);
  });
});

// Client review 2026-12-12 (x01): "Applications" shrank alone (adjustsFontSizeToFit) and looked smaller than Home,
// Search and Profile. One shared cap now: the most the four labels can grow while "Applications" still fits its tab.
describe('tabLabelScale', () => {
  // The wider label room (round 2) means 412 pt now stops just under 1.3; a tablet-wide window still reaches it.
  it('a wide window lets the labels grow to the usual 1.3 cap', () => {
    expect(tabLabelScale(480)).toBe(TAB_LABEL_MAX_SCALE);
    expect(tabLabelScale(412)).toBeGreaterThan(tabLabelScale(360));
  });

  it('a narrow phone grows them less, never below normal size', () => {
    expect(tabLabelScale(360)).toBeLessThan(TAB_LABEL_MAX_SCALE);
    expect(tabLabelScale(320)).toBeLessThan(tabLabelScale(360));
    expect(tabLabelScale(320)).toBeGreaterThanOrEqual(1);
    expect(tabLabelScale(200)).toBe(1);
  });

  // Round 2 (x06 at 320 pt, font scale 2): "Applicatio…" at 1.08. The label needs more room than the text alone (the
  // tab item keeps its own inset), so a 320-pt phone keeps the labels at their normal size.
  it('a 320-pt phone does not grow the labels at all, so "Applications" is never cut', () => {
    expect(tabLabelScale(320)).toBe(1);
  });
});
