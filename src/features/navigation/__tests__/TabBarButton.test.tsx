// Client feedback 2026-12-21 ("Touch is incomplete - upper part of circle is cutting out"): the default tab button
// draws Android's borderless ripple, a circle wider than the bar that the bar's top edge cuts flat. Our button has no
// ripple; the tab (icon + label) shrinks a little under the finger and springs back, like every other pressable.
import { act } from 'react';
import { Text } from 'react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { motion } from '@/theme/tokens';
import { fireEvent, render, screen } from '@/test/render';

import { TAB_PRESS_SCALE, TAB_PRESS_SPRING, TabBarButton } from '../TabBarButton';

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));

beforeEach(() => {
  mockReduceMotion = false;
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

const settle = async () => {
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
};

/** The button's current scale (Reanimated's test helper is typed without its argument). */
const scaleOf = (node: unknown) =>
  (getAnimatedStyle as unknown as (n: unknown) => { transform: { scale: number }[] })(node).transform[0]
    ?.scale ?? NaN;

function renderButton(onPress = jest.fn()) {
  return render(
    <TabBarButton
      testID="tabs.home"
      role="tab"
      aria-label="Home"
      aria-selected
      onPress={onPress}
      android_ripple={{ borderless: true }}
      pressOpacity={1}
      href="/"
      style={{ flex: 1 }}
    >
      <Text>Home</Text>
    </TabBarButton>,
  );
}

describe('TabBarButton', () => {
  it('has no ripple and keeps the tab role, label and selected state for the Maestro flows', async () => {
    const onPress = jest.fn();
    await renderButton(onPress);
    const button = screen.getByTestId('tabs.home');
    expect(button.props.android_ripple).toBeUndefined();
    expect(button.props.href).toBeUndefined();
    expect(button).toHaveProp('role', 'tab');
    // RN maps aria-* to the accessibility props.
    expect(button).toHaveProp('accessibilityLabel', 'Home');
    expect(button).toHaveProp('accessibilityState', expect.objectContaining({ selected: true }));
    expect(screen.getByText('Home')).toBeOnTheScreen();
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shrinks to 0.94 under the finger and springs back on release', async () => {
    await renderButton();
    const button = screen.getByTestId('tabs.home');
    expect(button).toHaveAnimatedStyle({ transform: [{ scale: 1 }] });
    await fireEvent(button, 'pressIn');
    await settle();
    expect(scaleOf(button)).toBeCloseTo(TAB_PRESS_SCALE, 3);
    await fireEvent(button, 'pressOut');
    await settle();
    expect(scaleOf(button)).toBeCloseTo(1, 3);
  });

  it('Reduce Motion: nothing moves', async () => {
    mockReduceMotion = true;
    await renderButton();
    const button = screen.getByTestId('tabs.home');
    await fireEvent(button, 'pressIn');
    await settle();
    expect(button).toHaveAnimatedStyle({ transform: [{ scale: 1 }] });
  });

  it('uses the shared press spring, so it feels like every other button', () => {
    expect(TAB_PRESS_SPRING).toEqual(motion.spring);
  });
});
