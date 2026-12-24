import { act } from 'react';
import { Text } from 'react-native';

import { resetFakeFiles } from '@/test/fakeFileSystem';
import { renderWithProviders, screen } from '@/test/render';

import { RefreshHint, REFRESH_HINT, resetRefreshHintForTests } from '../RefreshHint';
import { getDeviceFlag } from '@/lib/deviceFlags';

jest.mock('expo-file-system', () => jest.requireActual('@/test/fakeFileSystem').fakeFileSystemModule);

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));

const hidden = { includeHiddenElements: true } as const;
const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

beforeEach(() => {
  resetFakeFiles();
  resetRefreshHintForTests();
  mockReduceMotion = false;
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

const host = (enabled = true, key = 'a') => (
  <RefreshHint key={key} testID="l.hint" enabled={enabled}>
    <Text>list</Text>
  </RefreshHint>
);

describe('RefreshHint', () => {
  it('the first time: the list peeks down over the brand loader, the caption reads "Pull down to refresh" and fades, and the flag is set', async () => {
    await renderWithProviders(host());
    await screen.findByTestId('l.hint.caption', hidden);
    expect(screen.getByTestId('l.hint.caption', hidden)).toHaveTextContent('Pull down to refresh');
    expect(screen.getByTestId('l.hint.loader', hidden)).toBeOnTheScreen();
    // The list rides down to the peek depth...
    await advance(REFRESH_HINT.downMs);
    expect(screen.getByTestId('l.hint.body')).toHaveAnimatedStyle({ transform: [{ translateY: REFRESH_HINT.peek }] });
    // ...holds, and springs back.
    await advance(REFRESH_HINT.holdMs + 3000);
    expect(screen.getByTestId('l.hint.body')).toHaveAnimatedStyle({ transform: [{ translateY: 0 }] });
    expect(screen.getByTestId('l.hint.caption', hidden)).toHaveAnimatedStyle({ opacity: 0 });
    expect(screen.getByText('list')).toBeOnTheScreen();
    await expect(getDeviceFlag('refreshHint')).resolves.toBe(true);
  });

  it('plays once: a second mount after the flag is set shows nothing', async () => {
    const r = await renderWithProviders(host());
    await screen.findByTestId('l.hint.caption', hidden);
    await advance(5000);
    // A fresh JS session (app restart): only the stored flag can stop it now. A new key remounts the list.
    resetRefreshHintForTests();
    await r.rerender(host(true, 'b'));
    await advance(5000);
    expect(screen.queryByTestId('l.hint.caption', hidden)).toBeNull();
    expect(screen.queryByTestId('l.hint.loader', hidden)).toBeNull();
    expect(screen.getByText('list')).toBeOnTheScreen();
  });

  it('waits until enabled (a signed-in user on a loaded list) before it plays or sets the flag', async () => {
    await renderWithProviders(host(false));
    await advance(5000);
    expect(screen.queryByTestId('l.hint.caption', hidden)).toBeNull();
    await expect(getDeviceFlag('refreshHint')).resolves.toBe(false);
  });

  it('Reduce Motion: only the caption, the list stays put', async () => {
    mockReduceMotion = true;
    await renderWithProviders(host());
    await screen.findByTestId('l.hint.caption', hidden);
    expect(screen.queryByTestId('l.hint.loader', hidden)).toBeNull();
    await advance(REFRESH_HINT.downMs);
    expect(screen.getByTestId('l.hint.body')).toHaveAnimatedStyle({ transform: [{ translateY: 0 }] });
    await expect(getDeviceFlag('refreshHint')).resolves.toBe(true);
  });
});

// Client-eye review 2026-12-25. With every tab mounted at start (lazy: false), the unfocused My jobs list could claim
// the once-per-device hint while the user looked at Home, so nobody ever saw it: only a focused list may claim it.
// And on Home (no header, D37) the peek band and caption sat behind the status bar: they clear the top inset.
describe('RefreshHint: focus and the top inset', () => {
  const { IsFocusedContext } = jest.requireActual<
    typeof import('expo-router/build/react-navigation/core/useIsFocused')
  >('expo-router/build/react-navigation/core/useIsFocused');
  const { ContentTopInsetContext } = jest.requireActual<typeof import('../Screen')>('../Screen');
  const { StyleSheet } = jest.requireActual<typeof import('react-native')>('react-native');
  const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

  const inNavigator = (focused: boolean) => (
    <IsFocusedContext.Provider value={focused}>{host()}</IsFocusedContext.Provider>
  );

  it('an unfocused list (another tab, mounted in the background) neither plays nor claims the hint', async () => {
    await renderWithProviders(inNavigator(false));
    await advance(5000);
    expect(screen.queryByTestId('l.hint.caption', hidden)).toBeNull();
    await expect(getDeviceFlag('refreshHint')).resolves.toBe(false);
  });

  it('the hint waits for focus: it plays when the user arrives on that tab', async () => {
    const r = await renderWithProviders(inNavigator(false));
    await advance(1000);
    expect(screen.queryByTestId('l.hint.caption', hidden)).toBeNull();
    await r.rerender(inNavigator(true));
    await screen.findByTestId('l.hint.caption', hidden);
    await expect(getDeviceFlag('refreshHint')).resolves.toBe(true);
  });

  it('a focused list plays as before; a list outside any navigator counts as focused', async () => {
    await renderWithProviders(inNavigator(true));
    await screen.findByTestId('l.hint.caption', hidden);
  });

  it('the band and caption clear the top inset the screen hands down (Home: no header)', async () => {
    await renderWithProviders(
      <ContentTopInsetContext.Provider value={47}>{host()}</ContentTopInsetContext.Provider>,
    );
    await screen.findByTestId('l.hint.caption', hidden);
    expect(flat(screen.getByTestId('l.hint.band', hidden).props.style).top).toBe(47);
    expect(flat(screen.getByTestId('l.hint.caption', hidden).props.style).top).toBe(47 + 8);
  });

  it('a topInset prop wins over the screen; without either they sit at the top of the list', async () => {
    const r = await renderWithProviders(
      <ContentTopInsetContext.Provider value={47}>
        <RefreshHint testID="l.hint" topInset={20}>
          <Text>list</Text>
        </RefreshHint>
      </ContentTopInsetContext.Provider>,
    );
    await screen.findByTestId('l.hint.caption', hidden);
    expect(flat(screen.getByTestId('l.hint.band', hidden).props.style).top).toBe(20);
    expect(flat(screen.getByTestId('l.hint.caption', hidden).props.style).top).toBe(20 + 8);
    r.unmount();
    resetRefreshHintForTests();
    resetFakeFiles();
    await renderWithProviders(host(true, 'c'));
    await screen.findByTestId('l.hint.caption', hidden);
    expect(flat(screen.getByTestId('l.hint.band', hidden).props.style).top).toBe(0);
    expect(flat(screen.getByTestId('l.hint.caption', hidden).props.style).top).toBe(8);
  });
});
