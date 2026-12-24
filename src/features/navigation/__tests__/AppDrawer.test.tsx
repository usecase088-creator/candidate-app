// Client 2026-12-21 ("Add a sidebar - all imp items should be there and it should be static for all the pages",
// Naukri app reference), Raj approved 2026-12-22. One drawer, mounted once in the root layout, opened from the
// hamburger at the left of the TopBar / StackHeader (and the Home hero through the same store).
// Each test boots the whole app (slow on Raj's 8 GB laptop), so one boot covers several checks; the two flows that
// leave the screen (Interviews, Sign out) are in AppDrawerFlows.test.tsx.
import { useFonts } from 'expo-font';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { BackHandler, StyleSheet } from 'react-native';

import { appRoutes } from '@/test/appRoutes';
import { applicantMe } from '@/test/fixtures/applications';
import { API } from '@/test/msw/handlers';
import { installJobsBackend } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';

import { useDrawerStore } from '../drawerStore';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'cancel' })),
}));

// The whole app with the drawer over it: on Raj's 8 GB laptop the first test of the file takes longer than 5 s.
jest.setTimeout(30_000);

beforeEach(() => {
  resetAppState();
  useDrawerStore.setState({ open: false });
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

async function openDrawer() {
  await fireEvent.press(screen.getByTestId('drawer.open'));
  await screen.findByTestId('drawer.panel');
  expect(useDrawerStore.getState().open).toBe(true);
}

const expectRows = (section: string, rows: [string, string][]) => {
  const node = screen.getByTestId(`drawer.section.${section}`);
  // The row's title (the Notifications row also holds its badge).
  for (const [id, label] of rows)
    expect(within(node).getByTestId(`drawer.${id}.title`)).toHaveTextContent(label);
};

describe('AppDrawer', () => {
  it('signed in: opens from the TopBar hamburger with every item, the unread badge; the scrim, Back and a row close it', async () => {
    installJobsBackend({ me: applicantMe });
    server.use(http.get(`${API}/api/notifications`, () => HttpResponse.json({ data: [], unreadCount: 3 })));
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    await startSignedIn('/search', 'topbar');
    // Nothing of the drawer is mounted (or fetched) until it is opened.
    expect(screen.queryByTestId('drawer.panel')).toBeNull();
    expect(screen.getByTestId('drawer.open').props.accessibilityLabel).toBe('Menu');
    // Closed, the sheet sits just off the left edge: invisible, or its 24-px shadow greys the edge of every screen
    // (seen on the phone 2026-12-25) and is blurred again on every frame.
    // (The reanimated matcher skips nested style arrays, a known limitation: first frame in `style`, then animated.)
    const sheetOpacity = () => {
      const { style, jestAnimatedStyle } = screen.getByTestId('drawer.sheet', { includeHiddenElements: true }).props;
      return { ...StyleSheet.flatten(style), ...jestAnimatedStyle?.value }.opacity;
    };
    expect(sheetOpacity()).toBe(0);
    await openDrawer();
    await waitFor(() => expect(sheetOpacity()).toBe(1));

    // Header: who is signed in, with the profile strength.
    expect(await screen.findByTestId('drawer.header.name')).toHaveTextContent('Demo Applicant');
    expect(screen.getByTestId('drawer.header.headline')).toHaveTextContent('General Medicine');
    expect(screen.getByTestId('drawer.header.strength.percent')).toHaveTextContent(/^\d{1,3}%$/);
    expect(screen.queryByTestId('drawer.signin')).toBeNull();

    expectRows('jobs', [
      ['home', 'Home'],
      ['search', 'Search jobs'],
      ['saved', 'Saved jobs'],
      ['gov', 'Government jobs'],
      ['intl', 'International jobs'],
    ]);
    expectRows('activity', [
      ['myjobs', 'My jobs'],
      ['interviews', 'Interviews & offers'],
      ['notifications', 'Notifications'],
      ['cv', 'My CV'],
    ]);
    expectRows('account', [
      ['profile', 'Profile'],
      ['settings', 'Settings'],
      ['support', 'Support'],
      ['about', 'About'],
      ['conduct', 'Code of Conduct'],
      ['privacy', 'Privacy Policy'],
      ['terms', 'Terms & Conditions'],
      ['signout', 'Sign out'],
    ]);
    expect(await screen.findByTestId('drawer.notifications.badge')).toHaveTextContent('3');
    expect(screen.getByTestId('drawer.version')).toHaveTextContent(/^ApronHanger · Version 1\.0\.0$/);

    // The scrim closes it.
    await fireEvent.press(screen.getByRole('button', { name: 'Close menu' }));
    await waitFor(() => expect(useDrawerStore.getState().open).toBe(false));

    // The Android back button closes it first (the handler is registered only while open and uses the press up).
    await openDrawer();
    const handlers = listen.mock.calls
      .filter(([event]) => event === 'hardwareBackPress')
      .map(([, h]) => h as () => boolean | null | undefined);
    expect(handlers.length).toBeGreaterThan(0);
    let handled: boolean | null | undefined;
    // Async act: the close starts a Reanimated spring whose Jest mock schedules its own act; a sync act() here leaves
    // that scope dangling and the next test's render never flushes.
    await act(async () => {
      handled = handlers[handlers.length - 1]();
    });
    expect(handled).toBe(true);
    await waitFor(() => expect(useDrawerStore.getState().open).toBe(false));
    expect(screen.getByTestId('topbar.title')).toHaveTextContent('Search');
    listen.mockRestore();

    // A row opens its screen and closes the drawer.
    await openDrawer();
    await fireEvent.press(screen.getByTestId('drawer.settings'));
    expect(await screen.findByTestId('settings.screen')).toBeOnTheScreen();
    expect(useDrawerStore.getState().open).toBe(false);
  });

  it('a visitor gets Sign in and Create account, the job lists and the legal links, nothing personal', async () => {
    installJobsBackend();
    await renderRouter(appRoutes, { initialUrl: '/search' });
    await screen.findByTestId('topbar');
    await openDrawer();
    expect(screen.getByTestId('drawer.signin')).toHaveTextContent('Sign in');
    expect(screen.getByTestId('drawer.signup')).toHaveTextContent('Create account');
    expect(screen.getByTestId('drawer.section.jobs')).toBeOnTheScreen();
    expect(screen.queryByTestId('drawer.section.activity')).toBeNull();
    expect(screen.queryByTestId('drawer.header.name')).toBeNull();
    expect(screen.queryByTestId('drawer.signout')).toBeNull();
    expect(screen.queryByTestId('drawer.profile')).toBeNull();
    expect(screen.getByTestId('drawer.privacy')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('drawer.signin'));
    expect(await screen.findByTestId('login.screen')).toBeOnTheScreen();
    expect(useDrawerStore.getState().open).toBe(false);
  });
});
