import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { act } from 'react';
import { Text } from 'react-native';

import { render, screen } from '@/test/render';

import { FontGate, SPLASH_HIDE_DELAY_MS } from '../FontGate';
import { fontAssets, interAssets, MATERIAL_SYMBOLS_FONT } from '../fonts';
import { fonts } from '../tokens';

// Native boundaries: font loading and the splash screen.
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());
const firstFramesDrawn = () => act(async () => jest.advanceTimersByTime(SPLASH_HIDE_DELAY_MS + 50));

it('loads exactly the Inter faces the tokens name', () => {
  expect(Object.keys(interAssets).sort()).toEqual(Object.values(fonts).sort());
});

// Client 2026-12-21: icons popped in a frame late while expo-symbols loaded its font per icon; it loads here instead.
it('loads the Material Symbols face with Inter, so icons draw in the first frame', () => {
  expect(Object.keys(fontAssets).sort()).toEqual([...Object.values(fonts), MATERIAL_SYMBOLS_FONT].sort());
  expect(MATERIAL_SYMBOLS_FONT).toBe('MaterialSymbols_400Regular');
});

it('renders nothing and keeps the splash while fonts load', async () => {
  jest.mocked(useFonts).mockReturnValue([false, null]);
  await render(
    <FontGate>
      <Text>app</Text>
    </FontGate>,
  );
  expect(screen.queryByText('app')).toBeNull();
  expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  expect(useFonts).toHaveBeenCalledWith(fontAssets);
});

it('shows the app and hides the splash once fonts are loaded', async () => {
  jest.mocked(useFonts).mockReturnValue([true, null]);
  await render(
    <FontGate>
      <Text>app</Text>
    </FontGate>,
  );
  expect(screen.getByText('app')).toBeTruthy();
  await firstFramesDrawn();
  expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
});

it('still starts with the system font if loading fails (never stuck on the splash)', async () => {
  jest.mocked(useFonts).mockReturnValue([false, new Error('font missing')]);
  await render(
    <FontGate>
      <Text>app</Text>
    </FontGate>,
  );
  expect(screen.getByText('app')).toBeTruthy();
  await firstFramesDrawn();
  expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
});

it('keeps the splash while the app still holds it (e.g. session restore), then hides it', async () => {
  jest.mocked(useFonts).mockReturnValue([true, null]);
  const { rerender } = await render(
    <FontGate holdSplash>
      <Text>app</Text>
    </FontGate>,
  );
  await firstFramesDrawn();
  expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  await rerender(
    <FontGate holdSplash={false}>
      <Text>app</Text>
    </FontGate>,
  );
  await firstFramesDrawn();
  expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
});

// Filmed on the phone 2026-12-25: hidden in the same instant the app started drawing, the splash faded over the bare
// window (dark grey in dark mode) before Home was there.
it('the splash stays until the first frames are drawn', async () => {
  jest.mocked(useFonts).mockReturnValue([true, null]);
  await render(
    <FontGate>
      <Text>app</Text>
    </FontGate>,
  );
  expect(screen.getByText('app')).toBeTruthy();
  expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  await firstFramesDrawn();
  expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
});
