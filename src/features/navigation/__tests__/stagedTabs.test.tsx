// Start speed, measured on the phone 2026-12-26: mounting all four tabs before the first frame kept the splash up. Home
// mounts first, the hidden tabs follow one at a time, so a tab switch is still instant (client 2026-12-21).
import { useFonts } from 'expo-font';
import { fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

const hidden = { includeHiddenElements: true } as const;
const isMounted = (id: string) => screen.queryByTestId(id, hidden) !== null;
const OTHERS = ['search.screen', 'myjobs.screen', 'profile.screen'];

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
  installJobsBackend({ jobs: [makeJob({ id: 'j1' })] });
});

it('Home is up before any hidden tab, then the others mount by themselves, in tab order', async () => {
  await startSignedIn('/', 'home.screen');
  expect(OTHERS.filter(isMounted)).toEqual([]);
  await waitFor(() => expect(isMounted('search.screen')).toBe(true), { timeout: 3000 });
  expect(isMounted('profile.screen')).toBe(false);
  await waitFor(() => expect(OTHERS.filter(isMounted)).toEqual(OTHERS), { timeout: 3000 });
});

it('a tab tapped before its turn opens at once', async () => {
  await startSignedIn('/', 'home.screen');
  await fireEvent.press(screen.getByTestId('tabs.profile'));
  expect(await screen.findByTestId('profile.screen')).toBeOnTheScreen();
});
