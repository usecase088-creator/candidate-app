import { HeaderHeightContext, HeaderShownContext } from 'expo-router/react-navigation';
import { type ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { colors } from '@/theme/tokens';
import { renderHook, renderWithProviders, screen } from '@/test/render';

import {
  keyboardBehavior as androidBehavior,
  keyboardOffset as androidOffset,
} from '../keyboardBehavior.android';
import { keyboardBehavior as iosBehavior, keyboardOffset as iosOffset } from '../keyboardBehavior.ios';
import { Screen, useKeyboardOffset } from '../Screen';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

// The test provider reports no insets; these tests set a status bar height where it matters.
const mockInsets = { top: 0, bottom: 0, left: 0, right: 0 };
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => mockInsets,
}));

// React Native's StatusBar renders nothing, so the tree cannot show it. This stand-in keeps the same props stack React
// Native keeps (an entry per mounted StatusBar, updated in place, the last one wins) and exposes the winning style.
type BarEntry = { style: string | undefined };
jest.mock('expo-status-bar', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const stack: BarEntry[] = [];
  const StatusBar = ({ style }: { style?: string }) => {
    const entry = React.useRef<BarEntry>({ style });
    entry.current.style = style;
    React.useEffect(() => {
      const e = entry.current;
      stack.push(e);
      return () => {
        stack.splice(stack.indexOf(e), 1);
      };
    }, []);
    return null;
  };
  return { ...jest.requireActual('expo-status-bar'), StatusBar, __stack: stack };
});
const appliedStatusBarStyle = () => {
  const { __stack } = jest.requireMock<{ __stack: BarEntry[] }>('expo-status-bar');
  return __stack[__stack.length - 1]?.style;
};

it('renders its children on the theme background', async () => {
  await renderWithProviders(
    <Screen testID="login.screen">
      <Text>content</Text>
    </Screen>,
  );
  expect(screen.getByText('content')).toBeOnTheScreen();
  expect(flat(screen.getByTestId('login.screen').props.style).backgroundColor).toBe(colors.background);
});

it('scrolls when asked, keeping taps on buttons while the keyboard is open', async () => {
  await renderWithProviders(
    <Screen testID="s" scroll>
      <Text>content</Text>
    </Screen>,
  );
  expect(screen.getByTestId('s.scroll').props.keyboardShouldPersistTaps).toBe('handled');
});

// `behavior` lives on the KeyboardAvoidingView component, which RNTL does not expose; the platform files are tested below.
it('wraps content in a KeyboardAvoidingView', async () => {
  await renderWithProviders(
    <Screen testID="s">
      <Text>content</Text>
    </Screen>,
  );
  expect(screen.getByTestId('s.keyboard')).toBeOnTheScreen();
});

it('pads for the keyboard on iOS and on Android (edge-to-edge: the window no longer resizes reliably)', () => {
  expect(iosBehavior).toBe('padding');
  // Found on the phone: the focused Password field stayed under the keyboard at large text.
  expect(androidBehavior).toBe('padding');
});

// R3 #3: under a native stack header the KeyboardAvoidingView frame starts below the header, so iOS padding came out
// short by the header height. iOS offsets by it; Android resizes the window and needs none.
describe('keyboard offset under a native header', () => {
  it('iOS and Android offset by the header height (both pad from a frame that starts below it)', () => {
    expect(iosOffset(91)).toBe(91);
    expect(iosOffset(0)).toBe(0);
    expect(androidOffset(56)).toBe(56);
  });

  it('reads the header height of the stack the screen is in (none outside a stack)', async () => {
    const inStack = ({ children }: { children: ReactNode }) => (
      <HeaderHeightContext.Provider value={103}>{children}</HeaderHeightContext.Provider>
    );
    expect((await renderHook(() => useKeyboardOffset(), { wrapper: inStack })).result.current).toBe(103);
    expect((await renderHook(() => useKeyboardOffset())).result.current).toBe(0);
  });
});

// Found on the phone: pushed screens showed an empty status-bar-high band between the native header and the content,
// because Screen still padded the top inset the header already covers.
describe('top inset under a native header', () => {
  const underHeader = ({ children }: { children: ReactNode }) => (
    <HeaderShownContext.Provider value>{children}</HeaderShownContext.Provider>
  );

  it('a pushed screen (native header shown) does not pad the top inset, whatever edges it asks for', async () => {
    await renderWithProviders(
      <Screen testID="s" edges={['top', 'bottom']}>
        <Text>content</Text>
      </Screen>,
      { wrapper: underHeader },
    );
    expect(screen.getByTestId('s').props.edges).toMatchObject({ top: 'off', bottom: 'additive' });
  });

  it('a screen without a header (auth) keeps the top inset', async () => {
    await renderWithProviders(
      <Screen testID="s">
        <Text>content</Text>
      </Screen>,
    );
    expect(screen.getByTestId('s').props.edges).toMatchObject({ top: 'additive' });
  });
});

it('passes a refreshControl to its scroll view (pull to refresh on scrolling detail screens)', async () => {
  const { RefreshControl } = jest.requireActual<typeof import('react-native')>('react-native');
  const control = <RefreshControl refreshing={false} onRefresh={() => {}} />;
  await renderWithProviders(
    <Screen testID="s" scroll refreshControl={control}>
      <Text>content</Text>
    </Screen>,
  );
  expect(screen.getByTestId('s.scroll').props.refreshControl).toBe(control);
});

// Client-eye review 2026-12-25 (D37: Home paints from y=0, no header). Everything that sits at the top of such a
// screen must clear the status bar itself, and the status bar icons must suit what is behind them.
describe('a screen that paints under the status bar (no header, no top edge)', () => {
  const { onlineManager } = jest.requireActual<typeof import('@tanstack/react-query')>('@tanstack/react-query');
  const { OFFLINE_MESSAGE } = jest.requireActual<typeof import('../OfflineBanner')>('../OfflineBanner');
  const { ContentTopInsetContext, useContentTopInset } = jest.requireActual<typeof import('../Screen')>('../Screen');
  const { useContext } = jest.requireActual<typeof import('react')>('react');

  beforeEach(() => {
    mockInsets.top = 47;
  });
  afterEach(() => {
    mockInsets.top = 0;
    onlineManager.setOnline(true);
  });

  function Probe({ testID }: { testID: string }) {
    const fromContext = useContext(ContentTopInsetContext);
    const top = useContentTopInset();
    return <Text testID={testID}>{`${String(fromContext)}/${top}`}</Text>;
  }

  it('tells its content how much of the top inset it must clear itself (Home: the hero, the pinned bar, the refresh hint)', async () => {
    await renderWithProviders(
      <Screen testID="s" edges={[]} padded={false}>
        <Probe testID="probe" />
      </Screen>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('47/47');
  });

  it('a screen that takes the top edge, or sits under a header, has nothing left for its content to clear', async () => {
    await renderWithProviders(
      <Screen testID="s">
        <Probe testID="probe" />
      </Screen>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('0/0');
    const underHeader = ({ children }: { children: ReactNode }) => (
      <HeaderShownContext.Provider value>{children}</HeaderShownContext.Provider>
    );
    await renderWithProviders(
      <Screen testID="t" edges={[]}>
        <Probe testID="probe2" />
      </Screen>,
      { wrapper: underHeader },
    );
    expect(screen.getByTestId('probe2')).toHaveTextContent('0/0');
  });

  it('outside any Screen the content falls back to the safe-area inset itself', async () => {
    await renderWithProviders(<Probe testID="probe" />);
    expect(screen.getByTestId('probe')).toHaveTextContent('null/47');
  });

  it('offline: the banner pads for the status bar and takes the inset, so the content under it clears nothing twice', async () => {
    onlineManager.setOnline(false);
    await renderWithProviders(
      <Screen testID="s" edges={[]} padded={false}>
        <Probe testID="probe" />
      </Screen>,
    );
    const banner = screen.getByTestId('offline.banner');
    expect(banner).toHaveTextContent(OFFLINE_MESSAGE);
    expect(flat(banner.props.style).paddingTop).toBe(47 + 8);
    expect(screen.getByTestId('probe')).toHaveTextContent('0/0');
  });

  it('offline under a header: the banner keeps its usual padding', async () => {
    onlineManager.setOnline(false);
    const underHeader = ({ children }: { children: ReactNode }) => (
      <HeaderShownContext.Provider value>{children}</HeaderShownContext.Provider>
    );
    await renderWithProviders(
      <Screen testID="s" edges={[]}>
        <Text>content</Text>
      </Screen>,
      { wrapper: underHeader },
    );
    expect(flat(screen.getByTestId('offline.banner').props.style).paddingTop).toBe(8);
  });

  it('status bar icons: dark by default (D11), light when the screen asks (the navy Home hero)', async () => {
    const r = await renderWithProviders(
      <Screen testID="s">
        <Text>content</Text>
      </Screen>,
    );
    expect(appliedStatusBarStyle()).toBe('dark');
    await r.rerender(
      <Screen testID="s" statusBarStyle="light">
        <Text>content</Text>
      </Screen>,
    );
    expect(appliedStatusBarStyle()).toBe('light');
  });

  // The four tabs mount at once (lazy: false), Home first, so a StatusBar per mounted screen would leave Home's under
  // the others'. Only the focused screen mounts one: the screen on display decides, whatever mounted when.
  it('only the focused screen mounts its StatusBar: the one on display decides the icons', async () => {
    const { IsFocusedContext } = jest.requireActual<
      typeof import('expo-router/build/react-navigation/core/useIsFocused')
    >('expo-router/build/react-navigation/core/useIsFocused');
    const tabs = (on: 'home' | 'search') => (
      <>
        <IsFocusedContext.Provider value={on === 'home'}>
          <Screen testID="home" statusBarStyle="light">
            <Text>home</Text>
          </Screen>
        </IsFocusedContext.Provider>
        <IsFocusedContext.Provider value={on === 'search'}>
          <Screen testID="search">
            <Text>search</Text>
          </Screen>
        </IsFocusedContext.Provider>
      </>
    );
    const r = await renderWithProviders(tabs('home'));
    // Search mounted after Home, but it is not focused: Home's light icons.
    expect(appliedStatusBarStyle()).toBe('light');
    await r.rerender(tabs('search'));
    expect(appliedStatusBarStyle()).toBe('dark');
    await r.rerender(tabs('home'));
    expect(appliedStatusBarStyle()).toBe('light');
  });
});
