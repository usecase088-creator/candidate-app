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
