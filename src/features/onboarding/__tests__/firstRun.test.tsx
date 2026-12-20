// D36 item 8 (client approved 2026-12-20): one skippable screen on first open: pick your role and preferred city, so
// Home shows the right jobs. Never shown again after Skip or Continue.
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { useFilterStore } from '@/features/jobs/filterStore';
import { secureStorage } from '@/lib/secureStorage';
import { appRoutes } from '@/test/appRoutes';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { resetAppState } from '@/test/startSignedIn';

import { FIRST_RUN_DONE_KEY, FIRST_RUN_PREFS_KEY, useFirstRun } from '../firstRun';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

const JOBS = [
  makeJob({ id: 'n1', role: 'Staff Nurse', category: 'Nurses', city: 'Pune' }),
  makeJob({ id: 'd1', role: 'Cardiologist', category: 'Doctors', city: 'Mumbai' }),
];

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
  installJobsBackend({ jobs: JOBS });
  // A fresh install: nothing stored yet (resetAppState marks it done for every other test).
  useFirstRun.setState({ status: 'unknown', prefs: null, opened: false });
});

/** Skip / Continue set `done` at once and write the storage right after: wait for both, inside one act(). */
async function stored() {
  await waitFor(() => expect(useFirstRun.getState().status).toBe('done'));
  await act(async () => {
    await Promise.resolve();
  });
}

async function openFresh() {
  const app = await renderRouter(appRoutes, { initialUrl: '/' });
  await screen.findByTestId('welcome.screen');
  return app;
}

describe('first-time setup', () => {
  it('opens on the first start, over Home, with the role and city picks from the jobs', async () => {
    await openFresh();
    expect(screen.getByText('Welcome to ApronHanger')).toBeOnTheScreen();
    expect(await screen.findByTestId('welcome.role.Nurses')).toBeOnTheScreen();
    expect(screen.getByTestId('welcome.role.Doctors')).toBeOnTheScreen();
    expect(screen.getByTestId('welcome.city.Pune')).toBeOnTheScreen();
    expect(screen.getByTestId('welcome.city.Mumbai')).toBeOnTheScreen();
    expect(screen.getByTestId('welcome.skip')).toHaveProp('accessibilityLabel', 'Skip');
  });

  it('Continue keeps the picks: Home opens on that role, Search on that city, and it is stored', async () => {
    const app = await openFresh();
    await fireEvent.press(await screen.findByTestId('welcome.role.Nurses'));
    await fireEvent.press(screen.getByTestId('welcome.city.Pune'));
    await fireEvent.press(screen.getByTestId('welcome.continue'));
    expect(await screen.findByTestId('home.screen')).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/');
    expect(screen.queryByTestId('welcome.screen')).toBeNull();
    expect(useFilterStore.getState()).toMatchObject({ category: 'Nurses', city: 'Pune' });
    await stored();
    expect(await secureStorage.getItem(FIRST_RUN_DONE_KEY)).toBe('1');
    expect(JSON.parse((await secureStorage.getItem(FIRST_RUN_PREFS_KEY)) ?? '{}')).toEqual({
      category: 'Nurses',
      city: 'Pune',
    });
  });

  it('Skip goes to Home without picks and is not shown again', async () => {
    await openFresh();
    await fireEvent.press(screen.getByTestId('welcome.skip'));
    expect(await screen.findByTestId('home.screen')).toBeOnTheScreen();
    expect(useFilterStore.getState()).toMatchObject({ category: null, city: '' });
    await stored();
    expect(await secureStorage.getItem(FIRST_RUN_DONE_KEY)).toBe('1');
    // Back on Home later: no second setup.
    await fireEvent.press(screen.getByTestId('tabs.search'));
    await fireEvent.press(screen.getByTestId('tabs.home'));
    expect(screen.queryByTestId('welcome.screen')).toBeNull();
  });

  it('the system Back closes it for now: no loop back into it from Home, and it is not stored as done', async () => {
    await openFresh();
    await act(async () => router.back());
    expect(await screen.findByTestId('home.screen')).toBeOnTheScreen();
    expect(screen.queryByTestId('welcome.screen')).toBeNull();
    await fireEvent.press(screen.getByTestId('tabs.search'));
    await fireEvent.press(screen.getByTestId('tabs.home'));
    expect(screen.queryByTestId('welcome.screen')).toBeNull();
    expect(await secureStorage.getItem(FIRST_RUN_DONE_KEY)).toBeNull();
  });

  // Review 2026-12-20: the picks are put in the fields once, when the setup is finished. On a later start they are
  // read back only as Search's defaults (so a role or city the user cleared does not come back by itself).
  it('is not shown once done; a later start does not put the picks back into the fields', async () => {
    await secureStorage.setItem(FIRST_RUN_DONE_KEY, '1');
    await secureStorage.setItem(FIRST_RUN_PREFS_KEY, JSON.stringify({ category: 'Doctors', city: 'Mumbai' }));
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId('home.screen')).toBeOnTheScreen();
    await waitFor(() => expect(useFirstRun.getState().prefs).toEqual({ category: 'Doctors', city: 'Mumbai' }));
    expect(useFilterStore.getState()).toMatchObject({ category: null, city: '' });
    expect(screen.queryByTestId('welcome.screen')).toBeNull();
  });

  it('the setup text promises only what it does', async () => {
    await renderRouter(appRoutes, { initialUrl: '/' });
    expect(await screen.findByTestId('welcome.screen')).toBeOnTheScreen();
    expect(
      screen.getByText('Pick your role and city to start with: Home shows jobs for your role, and Search starts in your city. You can change both any time.'),
    ).toBeOnTheScreen();
  });

  it('a link straight to a job on the first start opens the job, not the setup', async () => {
    const app = await renderRouter(appRoutes, { initialUrl: '/job/n1' });
    expect(await screen.findByTestId('job.screen')).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/job/n1');
    expect(screen.queryByTestId('welcome.screen')).toBeNull();
  });
});
