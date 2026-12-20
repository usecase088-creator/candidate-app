// Client 2026-12-19: the three cross-fading photos become a living hero: a navy aurora, a tilt parallax from the
// phone's motion sensor, and the content on top. Raj 2026-12-20 ("more crazy animations"): the aurora is now a GPU
// shader (React Native Skia) with rising medical crosses and a glow under the finger, a heartbeat trace runs along the
// top row, and the content staggers in. Everything that moves stops while Home is not on screen or the app is in the
// background; Reduce Motion keeps it still.
import { act, fireEvent } from '@testing-library/react-native';
import { AppState, type AppStateStatus, Pressable, StyleSheet, Text } from 'react-native';

import { fakeDeviceMotion } from '@/test/fakeSensors';
import { renderWithProviders, screen } from '@/test/render';

import { HeroAurora } from '../HeroAurora';

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

let appStateHandler: (s: AppStateStatus) => void = () => undefined;
beforeEach(() => {
  mockReduceMotion = false;
  fakeDeviceMotion.reset();
  jest.clearAllMocks();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, h) => {
    appStateHandler = h as (s: AppStateStatus) => void;
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => jest.restoreAllMocks());

const onPress = jest.fn();
const show = (paused = false) =>
  renderWithProviders(
    <HeroAurora testID="home.hero" paused={paused}>
      <Text>content</Text>
      <Pressable testID="hero.button" accessibilityRole="button" accessibilityLabel="Go" onPress={onPress}>
        <Text>Go</Text>
      </Pressable>
    </HeroAurora>,
  );

const hidden = { includeHiddenElements: true };
/** Paths drawn on the canvas: the faint full trace, plus the glow and the bright core while it runs. */
const paths = () => screen.queryAllByTestId('skia.Path', hidden);

/** Lets the async isAvailableAsync() check settle. */
const settle = () => act(async () => undefined);

describe('HeroAurora', () => {
  it('draws the navy base, the GPU aurora shader, the heartbeat trace and the content over them', async () => {
    await show();
    // The base gradient stays under the canvas, so there is never a blank frame before the GPU draws.
    expect(screen.getByTestId('home.hero.base', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('home.hero.canvas', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('skia.Shader', hidden)).toBeOnTheScreen();
    expect(paths()).toHaveLength(3);
    expect(screen.getByText('content')).toBeOnTheScreen();
    // The decoration is invisible to screen readers.
    expect(screen.getByTestId('home.hero.aurora', hidden).props.importantForAccessibility).toBe(
      'no-hide-descendants',
    );
  });

  it('the content staggers in, each block in its own wrapper, in order', async () => {
    await show();
    expect(screen.getByTestId('home.hero.item.0')).toHaveTextContent('content');
    expect(screen.getByTestId('home.hero.item.1')).toHaveTextContent('Go');
  });

  it('a finger on the hero lights the aurora but never blocks the buttons in it', async () => {
    await show();
    const heroView = screen.getByTestId('home.hero');
    expect(typeof heroView.props.onTouchStart).toBe('function');
    expect(typeof heroView.props.onTouchEnd).toBe('function');
    // The hero only listens; it never becomes the touch responder.
    expect(heroView.props.onStartShouldSetResponder).toBeUndefined();
    await act(async () => {
      heroView.props.onTouchStart({ nativeEvent: { pageX: 50, pageY: 60 } });
    });
    await fireEvent.press(screen.getByTestId('hero.button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  // Raj 2026-12-21 ("make the banner crazier"): a tap sends a ring out from the finger; the shader also gets the
  // heartbeat head for the shockwave. Before any tap the ripple is long over (age past its 2.5 s life).
  it('a tap starts a ripple at the finger, and the shader gets the heartbeat head', async () => {
    await show();
    const uniforms = () =>
      (screen.getByTestId('skia.Shader', hidden).props.uniforms as { value: Record<string, unknown> }).value;
    expect(uniforms().u_rippleAge).toBeGreaterThanOrEqual(2.5);
    expect(typeof uniforms().u_head).toBe('number');
    await act(async () => {
      screen.getByTestId('home.hero').props.onTouchStart({ nativeEvent: { pageX: 50, pageY: 60 } });
    });
    expect(uniforms().u_rippleAge).toBeLessThan(2.5);
    expect(uniforms().u_ripple).toEqual([50, 60]);
  });

  it('the heartbeat only runs while Home is on screen: off screen just the faint trace stays', async () => {
    await show(true);
    expect(paths()).toHaveLength(1);
  });

  // Phone check 2026-12-19: the 28-pt fade left a blue haze under the white search pill. A rounded bottom edge
  // (like the profile cover) ends the hero cleanly, with no straight line across the page.
  it('has no fixed height: the content sets it (font scale 2), and ends in a rounded edge, not a haze', async () => {
    await show();
    const style = flat(screen.getByTestId('home.hero').props.style);
    expect(style.height).toBeUndefined();
    expect(style).toMatchObject({
      borderBottomLeftRadius: 28,
      borderBottomRightRadius: 28,
      overflow: 'hidden',
    });
    expect(screen.queryByTestId('home.hero.fade', { includeHiddenElements: true })).toBeNull();
  });

  it('follows the phone tilt while on screen and stops listening when unmounted', async () => {
    fakeDeviceMotion.available = true;
    const view = await show();
    await settle();
    expect(fakeDeviceMotion.addListener).toHaveBeenCalledTimes(1);
    expect(fakeDeviceMotion.setUpdateInterval).toHaveBeenCalledWith(33);
    await act(() => {
      fakeDeviceMotion.emit(0.8, 0);
      fakeDeviceMotion.emit(0.9, 0.3);
    });
    expect(fakeDeviceMotion.listeners.size).toBe(1);
    await view.unmount();
    expect(fakeDeviceMotion.listeners.size).toBe(0);
  });

  it('does not listen to the sensor while Home is not on screen', async () => {
    fakeDeviceMotion.available = true;
    await show(true);
    await settle();
    expect(fakeDeviceMotion.addListener).not.toHaveBeenCalled();
  });

  it('stops listening when the app goes to the background', async () => {
    fakeDeviceMotion.available = true;
    await show();
    await settle();
    expect(fakeDeviceMotion.listeners.size).toBe(1);
    await act(async () => appStateHandler('background'));
    expect(fakeDeviceMotion.listeners.size).toBe(0);
  });

  it('does nothing when the phone has no motion sensor', async () => {
    await show();
    await settle();
    expect(fakeDeviceMotion.addListener).not.toHaveBeenCalled();
  });

  it('Reduce Motion: the aurora is a still frame, no running heartbeat, no tilt', async () => {
    mockReduceMotion = true;
    fakeDeviceMotion.available = true;
    await show();
    await settle();
    expect(screen.getByTestId('skia.Shader', hidden)).toBeOnTheScreen();
    expect(paths()).toHaveLength(1);
    expect(fakeDeviceMotion.addListener).not.toHaveBeenCalled();
  });
});
