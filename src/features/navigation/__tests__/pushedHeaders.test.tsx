import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { appRoutes } from '@/test/appRoutes';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';

import { PUSHED_SCREEN_TITLES } from '../pushedScreens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

// D32: pushed screens use the stack header (back chevron + title). The stretched ghost "← Back" buttons and the
// duplicated in-content titles are gone; a deep link still has somewhere to go back to (the tabs are anchored).
// Review 2026-12-19: the header is our StackHeader (same 52-pt row as the tabs' TopBar), not the native one.
describe('pushed screens: stack header', () => {
  it.each([
    ['/settings', 'settings.screen', 'Settings'],
    ['/notifications', 'notifications.screen', 'Notifications'],
    ['/saved-jobs', 'saved.screen', 'Saved jobs'],
    ['/delete-account', 'delete.screen', 'Delete account'],
  ])(
    '%s shows its title once, in the stack header, with one Back button (the header chevron)',
    async (url, testID, title) => {
      installJobsBackend({ jobs: [], saved: [] });
      await startSignedIn(url, testID);
      // The header carries the title; the content does not repeat it...
      expect(screen.getAllByRole('header', { name: title })).toHaveLength(1);
      expect(screen.getByTestId('stack.header.title')).toHaveTextContent(title);
      // ...and the only Back button is the header's chevron.
      expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
      expect(screen.getAllByRole('button', { name: 'Go back' })).toHaveLength(1);
      expect(screen.getByTestId('stack.header.back')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: /back to/i })).toBeNull();
    },
  );

  it('every pushed route has a header title in sentence case (the root layout reads this map)', () => {
    expect(Object.keys(PUSHED_SCREEN_TITLES)).toEqual(
      expect.arrayContaining([
        'job/[id]',
        'saved-jobs',
        'gov-jobs',
        'intl-jobs',
        'notifications',
        'settings',
        'delete-account',
        'my-profile',
        'profile-builder',
        'cv-preview',
        'application/[id]',
        'apply/[jobId]/index',
        'apply/[jobId]/form',
        'apply/[jobId]/upload',
      ]),
    );
    // The website h1s in sentence case, without the emoji.
    // Review 2026-12-19: the website h1s were truncated in the bar at 360 dp; short forms fit at 320 pt too.
    expect(PUSHED_SCREEN_TITLES['gov-jobs']).toBe('Government jobs');
    expect(PUSHED_SCREEN_TITLES['intl-jobs']).toBe('International jobs');
    // Client review 2026-12-12: the role is in the header card, so the bar no longer repeats it.
    expect(PUSHED_SCREEN_TITLES['job/[id]']).toBe('Job details');
    for (const title of Object.values(PUSHED_SCREEN_TITLES)) {
      expect(title).toMatch(/^[A-Z][a-z]/);
    }
  });

  it('a job opened from Home goes back to Home with the system back', async () => {
    const job = makeJob({ id: 'j1', role: 'Staff Nurse' });
    installJobsBackend({ jobs: [job] });
    const app = await startSignedIn('/', 'home.screen');
    await fireEvent.press(await screen.findByTestId('job.open.j1'));
    await screen.findByTestId('job.screen');
    expect(screen.queryByRole('button', { name: /back to opportunities/i })).toBeNull();
    await act(async () => {
      router.back();
    });
    await waitFor(() => expect(app.getPathname()).toBe('/'));
  });

  it('a deep link to a job can still go back: it lands on Home (tabs are the anchor)', async () => {
    const job = makeJob({ id: 'j1', role: 'Staff Nurse' });
    installJobsBackend({ jobs: [job] });
    const app = await renderRouter(appRoutes, { initialUrl: '/job/j1' });
    await screen.findByTestId('job.screen');
    expect(router.canGoBack()).toBe(true);
    await act(async () => {
      router.back();
    });
    await waitFor(() => expect(app.getPathname()).toBe('/'));
  });

  it('the tabs keep their own chrome (no second header from the stack)', async () => {
    installJobsBackend({ jobs: [] });
    await startSignedIn('/', 'home.screen');
    // D33: the footer repeats the wordmark at the end of the page; the header brand must still be there once.
    expect(screen.getAllByTestId('home.greeting.brand')).toHaveLength(1);
    expect(screen.queryByTestId('topbar')).toBeNull();
    expect(screen.queryByTestId('stack.header')).toBeNull();
  });
});

describe('filters sheet options', () => {
  it('Android/web: a form sheet with one full-height detent so the pinned footer is on screen', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const base = require('../filterSheetOptions.ts').filterSheetOptions;
    expect(base).toMatchObject({ presentation: 'formSheet', sheetAllowedDetents: [1] });
  });

  it('iOS: the page sheet, not a form sheet (react-native-screens resizes a form sheet ScrollView to the whole sheet)', () => {
    // iPhone SE simulator, ios-e2e runs 1 and 2 (2026-11-22): in the form sheet the filter list covered the header
    // (run 1) or was blank (run 2), because the native form sheet forces its first ScrollView to the sheet's frame.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ios = require('../filterSheetOptions.ios').filterSheetOptions;
    expect(ios).toMatchObject({ headerShown: false, presentation: 'modal' });
    expect(ios.presentation).not.toBe('formSheet');
    expect(ios).not.toHaveProperty('sheetAllowedDetents');
  });
});
