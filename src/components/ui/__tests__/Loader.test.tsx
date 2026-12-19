import { act } from 'react';
import { StyleSheet } from 'react-native';

import { colors } from '@/theme/tokens';
import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { Loader, LoaderBar } from '../Loader';

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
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

describe('Loader', () => {
  it('three brand dots, 6 pt at md, hidden from screen readers under one "Loading" label', async () => {
    await renderWithProviders(<Loader testID="l" />);
    const root = screen.getByTestId('l');
    expect(root).toHaveProp('accessibilityLabel', 'Loading');
    expect(root).toHaveProp('accessibilityRole', 'progressbar');
    for (const i of [0, 1, 2]) {
      const dot = screen.getByTestId(`l.dot.${i}`, hidden);
      expect(flat(dot.props.style)).toMatchObject({ width: 6, height: 6, backgroundColor: colors.brand });
    }
  });

  it('sm is 4-pt dots; the colour can be given (buttons pass their text colour)', async () => {
    await renderWithProviders(<Loader testID="l" size="sm" color={colors.brandForeground} />);
    expect(flat(screen.getByTestId('l.dot.0', hidden).props.style)).toMatchObject({
      width: 4,
      backgroundColor: colors.brandForeground,
    });
  });

  it('the dots rise 5 pt and fall in a staggered wave (300 ms up, 300 down, 120 ms apart) and loop', async () => {
    await renderWithProviders(<Loader testID="l" />);
    const d0 = screen.getByTestId('l.dot.0', hidden);
    const d1 = screen.getByTestId('l.dot.1', hidden);
    await advance(0);
    expect(d0).toHaveAnimatedStyle({ transform: [{ translateY: 0 }] });
    await advance(300);
    expect(d0).toHaveAnimatedStyle({ transform: [{ translateY: -5 }] });
    expect(d1).not.toHaveAnimatedStyle({ transform: [{ translateY: -5 }] });
    await advance(120);
    expect(d1).toHaveAnimatedStyle({ transform: [{ translateY: -5 }] });
    await advance(180);
    expect(d0).toHaveAnimatedStyle({ transform: [{ translateY: 0 }] });
    await advance(300);
    expect(d0).toHaveAnimatedStyle({ transform: [{ translateY: -5 }] }); // looped
  });

  it('Reduce Motion: the dots stay still and the group pulses its opacity instead', async () => {
    mockReduceMotion = true;
    await renderWithProviders(<Loader testID="l" />);
    const d0 = screen.getByTestId('l.dot.0', hidden);
    const root = screen.getByTestId('l');
    await advance(600);
    expect(d0).toHaveAnimatedStyle({ transform: [{ translateY: 0 }] });
    expect(root).toHaveAnimatedStyle({ opacity: 0.4 });
    await advance(600);
    expect(root).toHaveAnimatedStyle({ opacity: 1 });
  });
});

describe('LoaderBar', () => {
  it('a 2-pt track with a brand segment sweeping across the measured width every second', async () => {
    await renderWithProviders(<LoaderBar testID="b" />);
    const track = screen.getByTestId('b');
    expect(flat(track.props.style)).toMatchObject({ height: 2, backgroundColor: colors.brandSoft });
    await fireEvent(track, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 2 } } });
    const seg = screen.getByTestId('b.segment', hidden);
    expect(flat(seg.props.style)).toMatchObject({ width: '40%', backgroundColor: colors.brand });
    await advance(0);
    expect(seg).toHaveAnimatedStyle({ transform: [{ translateX: -120 }] });
    await advance(1000);
    expect(seg).toHaveAnimatedStyle({ transform: [{ translateX: 300 }] });
  });

  it('Reduce Motion: no sweep, the track pulses', async () => {
    mockReduceMotion = true;
    await renderWithProviders(<LoaderBar testID="b" />);
    expect(screen.queryByTestId('b.segment', hidden)).toBeNull();
    await advance(600);
    expect(screen.getByTestId('b')).toHaveAnimatedStyle({ opacity: 0.4 });
  });
});
