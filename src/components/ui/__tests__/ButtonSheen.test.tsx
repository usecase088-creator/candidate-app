import { act } from 'react';
import { StyleSheet } from 'react-native';

import { colors } from '@/theme/tokens';
import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { Button, PRESS, SHEEN } from '../Button';

jest.mock('@/lib/haptics', () => ({ haptic: jest.fn() }));

let mockReduceMotion = false;
// Buttons in a navigator ask expo-router whether their screen is focused; outside one (this file's default) the hook
// throws and the button counts as focused.
let mockFocused: boolean | 'throw' = 'throw';
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useIsFocused: () => {
    if (mockFocused === 'throw') throw new Error("Couldn't find a focus context.");
    return mockFocused;
  },
}));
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
  mockFocused = 'throw';
});
afterEach(() => {
  jest.useRealTimers();
});

// Client review 2026-12-21: "add some animations to the buttons - make them stand out".
// The band is skewed about its middle, so its top and bottom corners reach this much further than its box.
const LEAN = Math.tan((SHEEN.skewDeg * Math.PI) / 180) * (48 / 2);
const OFF_LEFT = -SHEEN.width * 200 - LEAN;
const OFF_RIGHT = 200 + LEAN;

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
    expect(animated(sheen).transform?.[0].translateX).toBeCloseTo(OFF_LEFT, 0);
    await advance(SHEEN.sweepMs - 16);
    // Edge check 2026-12-30: parked at exactly 200 its skewed corner stayed visible as a grey sliver, top right.
    expect(animated(sheen).transform?.[0].translateX).toBeCloseTo(OFF_RIGHT, 0);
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

  // Perf review 2026-12-25: an endless `withRepeat` on every primary button (eager tabs: hidden ones too) kept the UI
  // thread busy for the life of the app. The sheen now sweeps a few times when the button becomes enabled, then rests.
  it('sweeps a bounded number of times after it becomes enabled, then rests off the left edge for good', async () => {
    await renderWithProviders(<Button testID="b" label="Go" onPress={() => {}} />);
    const sheen = screen.getByTestId('b.sheen', hidden);
    await act(async () => {
      fireEvent(screen.getByTestId('b'), 'layout', { nativeEvent: { layout: { width: 200, height: 48 } } });
    });
    expect(SHEEN.sweeps).toBeGreaterThanOrEqual(1);
    expect(SHEEN.sweeps).toBeLessThanOrEqual(3);
    // The last sweep is still a sweep...
    await advance((SHEEN.sweeps - 1) * SHEEN.periodMs + SHEEN.sweepMs / 2);
    const mid = animated(sheen).transform?.[0].translateX ?? NaN;
    expect(mid).toBeGreaterThan(-SHEEN.width * 200);
    expect(mid).toBeLessThan(200);
    // ...and after it the band parks off the left edge and never moves again.
    await advance(SHEEN.sweepMs / 2 + SHEEN.periodMs);
    expect(animated(sheen).transform?.[0].translateX).toBeCloseTo(OFF_LEFT, 0);
    await advance(SHEEN.periodMs * 3 + SHEEN.sweepMs / 2);
    expect(animated(sheen).transform?.[0].translateX).toBeCloseTo(OFF_LEFT, 0);
  });

  it('sweeps again when the button becomes enabled again (loading done)', async () => {
    const r = await renderWithProviders(<Button testID="b" label="Go" loading onPress={() => {}} />);
    await r.rerender(<Button testID="b" label="Go" onPress={() => {}} />);
    const sheen = screen.getByTestId('b.sheen', hidden);
    await act(async () => {
      fireEvent(screen.getByTestId('b'), 'layout', { nativeEvent: { layout: { width: 200, height: 48 } } });
    });
    await advance(SHEEN.sweepMs / 2);
    const mid = animated(sheen).transform?.[0].translateX ?? NaN;
    expect(mid).toBeGreaterThan(-SHEEN.width * 200);
    expect(mid).toBeLessThan(200);
  });

  it('no sheen on a small (in-row) button', async () => {
    await renderWithProviders(<Button testID="b" size="sm" label="Go" onPress={() => {}} />);
    expect(screen.queryByTestId('b.sheen', hidden)).toBeNull();
  });

  it('no sheen while the screen that holds the button is not focused', async () => {
    mockFocused = false;
    const r = await renderWithProviders(<Button testID="b" label="Go" onPress={() => {}} />);
    expect(screen.queryByTestId('b.sheen', hidden)).toBeNull();
    mockFocused = true;
    await r.rerender(<Button testID="b" label="Go" onPress={() => {}} />);
    expect(screen.getByTestId('b.sheen', hidden)).toBeOnTheScreen();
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
