// Client 2026-12-19: the three cross-fading photos become a living hero: a navy aurora (slow drifting blobs and a
// faint light sweep), a tilt parallax from the phone's motion sensor, and the content on top. Everything that moves
// stops while Home is not on screen or the app is in the background; Reduce Motion keeps it still.
import { act } from '@testing-library/react-native';
import { AppState, type AppStateStatus, StyleSheet, Text } from 'react-native';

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

const show = (paused = false) =>
  renderWithProviders(
    <HeroAurora testID="home.hero" paused={paused}>
      <Text>content</Text>
    </HeroAurora>,
  );

/** Lets the async isAvailableAsync() check settle. */
const settle = () => act(async () => undefined);

describe('HeroAurora', () => {
  it('draws the navy base, three aurora blobs, the light sweep and the content over them', async () => {
    await show();
    const hidden = { includeHiddenElements: true };
    expect(screen.getByTestId('home.hero.base', hidden)).toBeOnTheScreen();
    for (const i of [0, 1, 2]) expect(screen.getByTestId(`home.hero.blob.${i}`, hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('home.hero.sweep', hidden)).toBeOnTheScreen();
    expect(screen.getByText('content')).toBeOnTheScreen();
    // The decoration is invisible to screen readers.
    expect(screen.getByTestId('home.hero.aurora', hidden).props.importantForAccessibility).toBe('no-hide-descendants');
  });

  // Phone check 2026-12-19: the 28-pt fade left a blue haze under the white search pill. A rounded bottom edge
  // (like the profile cover) ends the hero cleanly, with no straight line across the page.
  it('has no fixed height: the content sets it (font scale 2), and ends in a rounded edge, not a haze', async () => {
    await show();
    const style = flat(screen.getByTestId('home.hero').props.style);
    expect(style.height).toBeUndefined();
    expect(style).toMatchObject({ borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden' });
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

  it('Reduce Motion: no sweep, no tilt; the blobs stay still', async () => {
    mockReduceMotion = true;
    fakeDeviceMotion.available = true;
    await show();
    await settle();
    expect(screen.queryByTestId('home.hero.sweep', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId('home.hero.blob.0', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(fakeDeviceMotion.addListener).not.toHaveBeenCalled();
  });
});
