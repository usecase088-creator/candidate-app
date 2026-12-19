// Client UI round (Dec 2026, "toggle squash"): the knob stretches as it slides, then lands round.
import { act } from 'react';
import { StyleSheet } from 'react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { colors } from '@/theme/tokens';
import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { Switch, THUMB_TRAVEL } from '../Switch';

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));
jest.mock('@/lib/haptics', () => ({ haptic: jest.fn() }));

const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};
type Transform = { transform: Record<string, number>[] };
const thumb = () => screen.getByTestId('s.thumb', { includeHiddenElements: true });
/** Reanimated's test helper is typed without its argument. */
const readStyle = getAnimatedStyle as unknown as (node: unknown) => unknown;
const part = (key: string) =>
  (readStyle(thumb()) as Transform).transform.find((t) => key in t)?.[key] ?? NaN;

beforeEach(() => {
  mockReduceMotion = false;
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

describe('Switch (toggle squash)', () => {
  it('off: outline-grey track (3:1); on: brand track', async () => {
    const { rerender } = await renderWithProviders(<Switch testID="s" value={false} />);
    expect(
      StyleSheet.flatten(screen.getByTestId('s', { includeHiddenElements: true }).props.style),
    ).toMatchObject({ backgroundColor: colors.controlBorder, width: 52, height: 32 });
    await rerender(<Switch testID="s" value />);
    expect(
      StyleSheet.flatten(screen.getByTestId('s', { includeHiddenElements: true }).props.style)
        .backgroundColor,
    ).toBe(colors.brand);
  });

  it('the knob stretches wide and flat mid-travel, then lands round at the far end', async () => {
    const { rerender } = await renderWithProviders(<Switch testID="s" value={false} />);
    await rerender(<Switch testID="s" value />);
    await advance(60);
    expect(part('scaleX')).toBeGreaterThan(1.05);
    expect(part('scaleY')).toBeLessThan(0.98);
    await advance(2000);
    expect(part('translateX')).toBeCloseTo(THUMB_TRAVEL, 1);
    expect(part('scaleX')).toBeCloseTo(1, 2);
    expect(part('scaleY')).toBeCloseTo(1, 2);
  });

  it('Reduce Motion: the knob jumps, no squash', async () => {
    mockReduceMotion = true;
    const { rerender } = await renderWithProviders(<Switch testID="s" value={false} />);
    await rerender(<Switch testID="s" value />);
    await advance(16);
    expect(part('translateX')).toBe(THUMB_TRAVEL);
    expect(part('scaleX')).toBe(1);
  });

  it('interactive: a switch for screen readers; a tap asks for the other value with a selection haptic', async () => {
    const onValueChange = jest.fn();
    await renderWithProviders(
      <Switch testID="s" value={false} onValueChange={onValueChange} accessibilityLabel="Job alerts" />,
    );
    const sw = screen.getByRole('switch', { name: 'Job alerts' });
    expect(sw.props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(sw);
    expect(onValueChange).toHaveBeenCalledWith(true);
    expect(haptic).toHaveBeenCalledWith('selection');
  });

  it('display only (the row around it is the control): not a separate target for touch or screen readers', async () => {
    await renderWithProviders(<Switch testID="s" value />);
    expect(screen.queryByRole('switch')).not.toBeOnTheScreen();
  });
});
