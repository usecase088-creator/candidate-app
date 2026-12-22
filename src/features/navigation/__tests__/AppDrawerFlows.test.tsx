// The drawer rows that leave the screen (see AppDrawer.test.tsx for the drawer itself).
import { useFonts } from 'expo-font';
import { fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { useSession } from '@/features/auth/sessionStore';
import { applicantMe } from '@/test/fixtures/applications';
import { installJobsBackend } from '@/test/msw/jobs';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';

import { useDrawerStore } from '../drawerStore';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

jest.setTimeout(30_000);

beforeEach(() => {
  resetAppState();
  useDrawerStore.setState({ open: false });
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

async function openDrawer() {
  await fireEvent.press(screen.getByTestId('drawer.open'));
  await screen.findByTestId('drawer.panel');
}

describe('AppDrawer flows', () => {
  it('Interviews & offers opens My jobs on its Interviews part', async () => {
    installJobsBackend({ me: applicantMe });
    await startSignedIn('/search', 'topbar');
    await openDrawer();
    await fireEvent.press(screen.getByTestId('drawer.interviews'));
    const tab = await screen.findByTestId('myjobs.segment.interviews');
    await waitFor(() => expect(tab.props.accessibilityState?.selected).toBe(true));
    expect(useDrawerStore.getState().open).toBe(false);
  });

  it('Sign out ends the session like the Profile tab does and closes the drawer', async () => {
    installJobsBackend({ me: applicantMe });
    await startSignedIn('/search', 'topbar');
    await openDrawer();
    await fireEvent.press(screen.getByTestId('drawer.signout'));
    await screen.findByTestId('login.screen');
    expect(useSession.getState().status).toBe('signedOut');
    expect(useDrawerStore.getState().open).toBe(false);
  });
});
