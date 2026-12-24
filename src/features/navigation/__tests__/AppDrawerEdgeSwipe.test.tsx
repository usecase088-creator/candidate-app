// Perf/UX review 2026-12-25: the drawer's 24-pt left-edge pan wrapped the whole app, so on every pushed screen it
// fought the platform back gesture (the iOS back swipe, Android gesture navigation). The edge pan is on only while a
// tab root shows (nothing pushed) or while the drawer is open; the hamburger opens the drawer everywhere.
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { installJobsBackend } from '@/test/msw/jobs';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';

import { useDrawerStore } from '../drawerStore';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

type PanLike = { config: { enabled?: boolean } };
const mockPans: PanLike[] = [];
jest.mock('react-native-gesture-handler', () => {
  const actual = jest.requireActual('react-native-gesture-handler');
  return {
    ...actual,
    Gesture: {
      ...actual.Gesture,
      Pan: () => {
        const pan = actual.Gesture.Pan();
        mockPans.push(pan);
        return pan;
      },
    },
  };
});

jest.setTimeout(30_000);

beforeEach(() => {
  resetAppState();
  mockPans.length = 0;
  useDrawerStore.setState({ open: false });
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

/** The gesture the detector holds now (the drawer rebuilds it when open or the route changes). */
const edgePanEnabled = () => {
  const pan = mockPans[mockPans.length - 1];
  expect(pan).toBeDefined();
  return pan.config.enabled !== false;
};

describe('AppDrawer edge swipe', () => {
  it('is on at a tab root, off on a pushed screen (the platform back gesture owns that edge), on again when back', async () => {
    installJobsBackend();
    await startSignedIn('/search', 'topbar');
    expect(edgePanEnabled()).toBe(true);

    await act(async () => {
      router.push('/settings');
    });
    await screen.findByTestId('settings.screen');
    expect(edgePanEnabled()).toBe(false);

    // Open: the pan closes the drawer, wherever the user is.
    await act(async () => {
      useDrawerStore.getState().openDrawer();
    });
    await screen.findByTestId('drawer.panel');
    expect(edgePanEnabled()).toBe(true);
    await fireEvent.press(screen.getByTestId('drawer.close'));
    await waitFor(() => expect(useDrawerStore.getState().open).toBe(false));
    expect(edgePanEnabled()).toBe(false);

    await act(async () => {
      router.back();
    });
    await waitFor(() => expect(screen.getByTestId('topbar.title')).toHaveTextContent('Search'));
    expect(edgePanEnabled()).toBe(true);
  });
});
