// Client UI round (Dec 2026, "liquid heart"): the save control is a heart that fills like a glass, sloshes, settles
// and pops (transitions.dev "Like button" + the reel's "fills like a glass, sloshes, then settles").
import { act } from 'react';

import { colors } from '@/theme/tokens';
import { renderWithProviders, screen } from '@/test/render';

import { HEART_BOTTOM, HEART_TOP, heartLevel, heartOutline, LiquidHeart, wavePath } from '../LiquidHeart';

const hidden = { includeHiddenElements: true } as const;

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));

const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

beforeEach(() => {
  mockReduceMotion = false;
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe('liquid heart geometry', () => {
  it('heartLevel: empty sits at the bottom of the heart, full at the top', () => {
    expect(heartLevel(0)).toBe(HEART_BOTTOM);
    expect(heartLevel(1)).toBe(HEART_TOP);
    expect(heartLevel(0.5)).toBeCloseTo((HEART_BOTTOM + HEART_TOP) / 2);
  });

  it('wavePath: a closed shape from the surface down to the bottom of the box', () => {
    const d = wavePath(12, 0, 0);
    expect(d.startsWith('M0 12')).toBe(true);
    expect(d.endsWith('L24 24 L0 24 Z')).toBe(true);
  });

  it('wavePath: a still surface is flat; a sloshing one is not', () => {
    const ys = (d: string) =>
      [...d.matchAll(/L(\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)]
        .filter((m) => Number(m[1]) <= 24 && Number(m[2]) < 24)
        .map((m) => Number(m[2]));
    expect(new Set(ys(wavePath(10, 0, 0)))).toEqual(new Set([10]));
    expect(new Set(ys(wavePath(10, 1.5, 0))).size).toBeGreaterThan(1);
  });
});

describe('LiquidHeart', () => {
  it('outline is muted when not saved and the heart red when saved (react-native-svg processes the colour)', async () => {
    expect(heartOutline(false)).toBe(colors.mutedForeground);
    expect(heartOutline(true)).toBe(colors.heart);
    const { rerender } = await renderWithProviders(<LiquidHeart testID="h" saved={false} size={22} />);
    const off = screen.getByTestId('h.outline', hidden).props.stroke as unknown;
    await rerender(<LiquidHeart testID="h" saved size={22} />);
    expect(screen.getByTestId('h.outline', hidden).props.stroke).not.toEqual(off);
    expect(screen.getByTestId('h.liquid', hidden)).toBeOnTheScreen();
  });

  it("the user's own save pops to 1.2 and back, with a particle burst", async () => {
    const { rerender } = await renderWithProviders(
      <LiquidHeart testID="h" saved={false} size={22} celebrate={false} />,
    );
    expect(screen.queryByTestId('h.burst', hidden)).not.toBeOnTheScreen();
    await rerender(<LiquidHeart testID="h" saved size={22} celebrate />);
    expect(screen.getByTestId('h.burst', hidden)).toBeOnTheScreen();
    await advance(330 + 110);
    expect(screen.getByTestId('h')).toHaveAnimatedStyle({ transform: [{ scale: 1.2 }] });
    await advance(2000);
    expect(screen.getByTestId('h')).toHaveAnimatedStyle({ transform: [{ scale: 1 }] });
  });

  it('a heart that is already saved (list load, recycled cell) does not pop or burst', async () => {
    await renderWithProviders(<LiquidHeart testID="h" saved size={22} celebrate={false} />);
    expect(screen.queryByTestId('h.burst', hidden)).not.toBeOnTheScreen();
    await advance(440);
    expect(screen.getByTestId('h')).toHaveAnimatedStyle({ transform: [{ scale: 1 }] });
  });

  it('Reduce Motion: no pop and no burst, the heart is simply filled', async () => {
    mockReduceMotion = true;
    const { rerender } = await renderWithProviders(
      <LiquidHeart testID="h" saved={false} size={22} celebrate={false} />,
    );
    await rerender(<LiquidHeart testID="h" saved size={22} celebrate />);
    expect(screen.queryByTestId('h.burst', hidden)).not.toBeOnTheScreen();
    await advance(440);
    expect(screen.getByTestId('h')).toHaveAnimatedStyle({ transform: [{ scale: 1 }] });
  });

  it('is decoration for screen readers (the button around it carries the label)', async () => {
    await renderWithProviders(<LiquidHeart testID="h" saved size={22} />);
    expect(screen.getByTestId('h.art', hidden)).toHaveProp(
      'importantForAccessibility',
      'no-hide-descendants',
    );
  });
});
