import { act } from 'react';
import { StyleSheet } from 'react-native';

import { colors } from '@/theme/tokens';
import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { Button, PRESS, SHEEN } from '../Button';

jest.mock('@/lib/haptics', () => ({ haptic: jest.fn() }));

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
type Transform = { translateX?: number; scale?: number }[];
// The reanimated matcher skips nested style arrays (a known limitation), so read the animated style directly.
const animated = (el: { props: { jestAnimatedStyle?: { value: { transform?: Transform; opacity?: number } } } }) =>
  el.props.jestAnimatedStyle?.value ?? {};
const hidden = { includeHiddenElements: true } as const;
const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

beforeEach(() => {
  jest.useFakeTimers();
  mockReduceMotion = false;
});
afterEach(() => {
  jest.useRealTimers();
});

// Client review 2026-12-21: "add some animations to the buttons - make them stand out".
describe('Button sheen (primary)', () => {
  it('a primary button carries a soft diagonal sheen band: 35% wide, skewed 18 degrees, white at 18%', async () => {
    await renderWithProviders(<Button testID="b" label="Go" onPress={() => {}} />);
    const sheen = screen.getByTestId('b.sheen', hidden);
    expect(sheen).toHaveProp('pointerEvents', 'none');
    const style = flat(sheen.props.style);
    expect(style).toMatchObject({ position: 'absolute', width: '35%', backgroundColor: colors.sheen });
    expect(style.opacity).toBe(SHEEN.opacity);
    await act(async () => {
      fireEvent(screen.getByTestId('b'), 'layout', { nativeEvent: { layout: { width: 200, height: 48 } } });
    });
    // It starts off the left edge (its own width), sweeps across in 900 ms and rests off the right edge until the next pass.
    await advance(16);
    expect(animated(sheen).transform?.[0].translateX).toBeCloseTo(-SHEEN.width * 200, 0);
    await advance(SHEEN.sweepMs - 16);
    expect(sheen).toHaveAnimatedStyle({ transform: [{ translateX: 200 }, { skewX: `${SHEEN.skewDeg}deg` }] });
    // Parked until the next pass, then sweeping again.
    await advance(SHEEN.periodMs - SHEEN.sweepMs + SHEEN.sweepMs / 2);
    const mid = animated(sheen).transform?.[0].translateX ?? NaN;
    expect(mid).toBeGreaterThan(-SHEEN.width * 200);
    expect(mid).toBeLessThan(200);
  });

  it('no sheen on a secondary or outline button, nor when a caller turns it off; a caller can turn it on elsewhere', async () => {
    await renderWithProviders(
      <>
        <Button testID="s" variant="secondary" label="Go" onPress={() => {}} />
        <Button testID="o" variant="outline" label="Go" onPress={() => {}} />
        <Button testID="off" label="Go" sheen={false} onPress={() => {}} />
        <Button testID="on" variant="brand" label="Go" sheen onPress={() => {}} />
      </>,
    );
    expect(screen.queryByTestId('s.sheen', hidden)).toBeNull();
    expect(screen.queryByTestId('o.sheen', hidden)).toBeNull();
    expect(screen.queryByTestId('off.sheen', hidden)).toBeNull();
    expect(screen.getByTestId('on.sheen', hidden)).toBeOnTheScreen();
  });

  it('stops while loading, in progress or disabled, and never runs under Reduce Motion', async () => {
    const r = await renderWithProviders(<Button testID="b" label="Go" loading onPress={() => {}} />);
    expect(screen.queryByTestId('b.sheen', hidden)).toBeNull();
    await r.rerender(<Button testID="b" label="Go" progress="indeterminate" onPress={() => {}} />);
    expect(screen.queryByTestId('b.sheen', hidden)).toBeNull();
    await r.rerender(<Button testID="b" label="Go" disabled onPress={() => {}} />);
    expect(screen.queryByTestId('b.sheen', hidden)).toBeNull();
    await r.rerender(<Button testID="b" label="Go" onPress={() => {}} />);
    expect(screen.getByTestId('b.sheen', hidden)).toBeOnTheScreen();
    mockReduceMotion = true;
    await r.rerender(<Button testID="b" label="Go" variant="brand" sheen onPress={() => {}} />);
    expect(screen.queryByTestId('b.sheen', hidden)).toBeNull();
  });

  it('presses firmer: scale 0.96 and a one-step darker navy while held, springing back on release', async () => {
    await renderWithProviders(<Button testID="b" label="Go" onPress={() => {}} />);
    const el = screen.getByTestId('b');
    const tint = screen.getByTestId('b.pressTint', hidden);
    expect(flat(tint.props.style).backgroundColor).toBe(colors.primaryPressed);
    expect(tint).toHaveAnimatedStyle({ opacity: 0 });
    await fireEvent(el, 'pressIn');
    await advance(2000);
    expect(animated(el).transform).toEqual([{ scale: PRESS.scale }]);
    expect(tint).toHaveAnimatedStyle({ opacity: 1 });
    await fireEvent(el, 'pressOut');
    // The lighter spring overshoots a little on the way back...
    let peak = 0;
    for (let t = 0; t < 600; t += 16) {
      await advance(16);
      peak = Math.max(peak, animated(el).transform?.[0].scale ?? 0);
    }
    expect(peak).toBeGreaterThan(1);
    // ...and settles.
    await advance(3000);
    expect(animated(el).transform).toEqual([{ scale: 1 }]);
    expect(tint).toHaveAnimatedStyle({ opacity: 0 });
  });

  it('secondary buttons keep the plain press (no tint, system scale)', async () => {
    await renderWithProviders(<Button testID="s" variant="secondary" label="Go" onPress={() => {}} />);
    expect(screen.queryByTestId('s.pressTint', hidden)).toBeNull();
  });
});
