// Found on the phone 2026-12-25: a link to a page that does not exist opened expo-router's black "Unmatched Route"
// developer screen. The website shows a page with one button, "Go to opportunities"; so does the app.
import { useFonts } from 'expo-font';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { appRoutes } from '@/test/appRoutes';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
  installJobsBackend({ jobs: [makeJob({ id: 'j1' })] });
});

describe('a link to a page that does not exist', () => {
  it('signed in: our own screen under our header, and the button goes Home', async () => {
    const app = await startSignedIn('/no-such-page', 'notFound.screen');
    expect(screen.getByTestId('stack.header.title')).toHaveTextContent('Page not found');
    expect(screen.queryByText(/unmatched route/i)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Go to opportunities' }));
    await screen.findByTestId('home.screen');
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect(screen.queryByTestId('notFound.screen')).toBeNull();
  });

  it('a guest gets it too, without being asked to sign in', async () => {
    const app = await renderRouter(appRoutes, { initialUrl: '/jobs/old/link' });
    await screen.findByTestId('notFound.screen');
    await fireEvent.press(screen.getByRole('button', { name: 'Go to opportunities' }));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
  });
});
