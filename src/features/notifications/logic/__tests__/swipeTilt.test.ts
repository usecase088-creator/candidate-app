// Velocity tilt (client list 2026-12-18: "the bubble swings with how fast you drag"): a notification card follows a
// sideways drag and leans with the speed of the finger; a long or fast swipe marks it as read.
import { isHorizontalDrag, MAX_TILT, shouldCommit, tiltFor } from '../swipeTilt';

describe('tiltFor', () => {
  it('leans with the drag speed (px per ms from PanResponder)', () => {
    expect(tiltFor(0)).toBe(0);
    expect(tiltFor(0.4)).toBeCloseTo(6);
    expect(tiltFor(-0.4)).toBeCloseTo(-6);
  });

  it('never leans past the maximum', () => {
    expect(tiltFor(5)).toBe(MAX_TILT);
    expect(tiltFor(-5)).toBe(-MAX_TILT);
  });
});

describe('shouldCommit', () => {
  it('a drag past 35 % of the width commits', () => {
    expect(shouldCommit(130, 0, 360)).toBe(true);
    expect(shouldCommit(-130, 0, 360)).toBe(true);
    expect(shouldCommit(120, 0, 360)).toBe(false);
  });

  it('a fast flick commits even when short, in the direction it was moving', () => {
    expect(shouldCommit(40, 0.9, 360)).toBe(true);
    expect(shouldCommit(-40, -0.9, 360)).toBe(true);
    // Fast, but back toward the start: no.
    expect(shouldCommit(40, -0.9, 360)).toBe(false);
  });

  it('a slow short drag springs back', () => {
    expect(shouldCommit(60, 0.2, 360)).toBe(false);
  });
});

describe('isHorizontalDrag', () => {
  it('takes clearly sideways moves only, so the list still scrolls', () => {
    expect(isHorizontalDrag(16, 2)).toBe(true);
    expect(isHorizontalDrag(8, 0)).toBe(false);
    expect(isHorizontalDrag(16, 14)).toBe(false);
    expect(isHorizontalDrag(-20, 4)).toBe(true);
  });
});
