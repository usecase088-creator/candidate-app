// D36 items 1 and 3 (client approved 2026-12-20): the Profile tab is a short hub, like Zomato and District: photo, name
// and profile strength, then a menu. The full profile moved to a pushed "My profile" screen. The footer's links (About,
// Code of Conduct, Privacy, Terms, Support) sit at the end under "More", with the logo and the app version.
import Constants from 'expo-constants';
import { useFonts } from 'expo-font';
import * as WebBrowser from 'expo-web-browser';
import { act, fireEvent, screen, waitFor, within , renderRouter } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { Linking, StyleSheet } from 'react-native';

import { useSession } from '@/features/auth/sessionStore';
import { ABOUT_URL, CODE_OF_CONDUCT_URL, PRIVACY_URL, TERMS_URL } from '@/lib/site';
import { applicantMe } from '@/test/fixtures/applications';
import { API } from '@/test/msw/handlers';
import { installJobsBackend } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { appRoutes } from '@/test/appRoutes';
import { spacing } from '@/theme/tokens';


jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'cancel' })),
}));

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
  jest.mocked(WebBrowser.openBrowserAsync).mockClear();
});

async function openHub() {
  await startSignedIn('/profile', 'profile.screen');
  await screen.findByTestId('profile.hub.strength');
}

describe('Profile hub', () => {
  it('shows the photo, the name and the profile strength, not the full profile', async () => {
    installJobsBackend({ me: applicantMe });
    await openHub();
    expect(screen.getByTestId('profile.hub.avatar')).toBeOnTheScreen();
    expect(screen.getByTestId('profile.hub.name')).toHaveTextContent(String(applicantMe.profile?.name ?? ''));
    expect(screen.getByTestId('profile.hub.strength.percent')).toHaveTextContent(/^\d{1,3}%$/);
    // The CV sections and the stats live on "My profile" now.
    expect(screen.queryByTestId('profile.sections')).toBeNull();
    expect(screen.queryByTestId('profile.checklist')).toBeNull();
  });

  it('the menu: View / edit profile, My CV, Saved jobs, Settings, then More, then Sign out', async () => {
    installJobsBackend({ me: applicantMe });
    await openHub();
    const profile = screen.getByTestId('profile.group.profile');
    expect(within(profile).getByTestId('profile.view')).toHaveTextContent('View / edit profile');
    expect(within(profile).getByTestId('profile.cv')).toHaveTextContent('My CV');
    expect(within(profile).getByTestId('profile.saved')).toHaveTextContent('Saved jobs');
    expect(within(screen.getByTestId('profile.group.account')).getByTestId('profile.settings')).toHaveTextContent(
      'Settings',
    );
    expect(screen.getByTestId('profile.group.more.header')).toHaveTextContent('More');
    expect(screen.getByTestId('profile.signout')).toHaveTextContent('Sign out');
  });

  // Edge check 2026-12-30: with no header of its own the Sign out card touched the More card above it.
  it('Sign out is its own card, with a gap above it', async () => {
    installJobsBackend({ me: applicantMe });
    await openHub();
    expect(StyleSheet.flatten(screen.getByTestId('profile.signout.wrap').props.style).marginTop).toBe(spacing['4']);
  });

  it('View / edit profile opens My profile with the full profile', async () => {
    installJobsBackend({ me: applicantMe });
    await openHub();
    await fireEvent.press(screen.getByTestId('profile.view'));
    expect(await screen.findByTestId('myprofile.screen')).toBeOnTheScreen();
    expect(await screen.findByTestId('profile.hero')).toBeOnTheScreen();
  });

  it('the strength line opens the profile builder while the profile is not complete', async () => {
    installJobsBackend({ me: applicantMe });
    await openHub();
    await fireEvent.press(screen.getByTestId('profile.hub.strength'));
    expect(await screen.findByTestId('builder.screen')).toBeOnTheScreen();
  });

  // Review of 6b83470 (UX 7): one Saved jobs screen, the My jobs part (was a second, pushed copy).
  it('Saved jobs opens My jobs on its Saved part', async () => {
    installJobsBackend({ me: applicantMe, saved: [] });
    await openHub();
    await fireEvent.press(screen.getByTestId('profile.saved'));
    expect(await screen.findByTestId('saved.screen')).toBeOnTheScreen();
    expect(screen.getByTestId('myjobs.segment.saved')).toBeSelected();
  });

  // Review of 6b83470 (UX 14): the hub reloads with a pull, like the other tabs.
  it('pull to refresh loads the profile again', async () => {
    let calls = 0;
    installJobsBackend({ me: applicantMe });
    server.use(
      http.get(`${API}/api/candidates/me`, () => {
        calls += 1;
        return HttpResponse.json(applicantMe);
      }),
    );
    await openHub();
    const before = calls;
    const scroll = screen.getByTestId('profile.scroll');
    await act(async () => scroll.props.refreshControl.props.onRefresh());
    await waitFor(() => expect(calls).toBeGreaterThan(before));
  });

  it('opens Settings', async () => {
    installJobsBackend({ me: applicantMe });
    await openHub();
    await fireEvent.press(screen.getByTestId('profile.settings'));
    expect(await screen.findByTestId('settings.screen')).toBeOnTheScreen();
  });

  it('Sign out signs out', async () => {
    installJobsBackend({ me: applicantMe });
    await openHub();
    await fireEvent.press(screen.getByTestId('profile.signout'));
    await screen.findByTestId('login.screen');
    expect(useSession.getState().status).toBe('signedOut');
  });

  it('still offers Sign out and the menu when the profile cannot be loaded', async () => {
    installJobsBackend({ me: applicantMe });
    server.use(
      http.get(`${API}/api/candidates/me`, () => HttpResponse.json({ error: 'x' }, { status: 500 })),
    );
    await startSignedIn('/profile', 'profile.screen');
    expect(await screen.findByTestId('profile.hub.error')).toBeOnTheScreen();
    expect(screen.getByTestId('profile.signout')).toBeOnTheScreen();
    expect(screen.getByTestId('profile.settings')).toBeOnTheScreen();
  });
});

describe('More (the footer moved here, D36 item 1)', () => {
  it('lists About, Code of Conduct, Privacy Policy, Terms & Conditions and Support; legal pages open in the app', async () => {
    installJobsBackend({ me: applicantMe });
    await openHub();
    const more = screen.getByTestId('profile.group.more');
    const rows = [
      ['profile.more.about', 'About', ABOUT_URL],
      ['profile.more.conduct', 'Code of Conduct', CODE_OF_CONDUCT_URL],
      ['profile.more.privacy', 'Privacy Policy', PRIVACY_URL],
      ['profile.more.terms', 'Terms & Conditions', TERMS_URL],
    ] as const;
    for (const [id, label, url] of rows) {
      expect(within(more).getByTestId(id)).toHaveTextContent(label);
      await fireEvent.press(screen.getByTestId(id));
      expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith(url);
    }
  });

  it('Support opens the mail app with the website address', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    installJobsBackend({ me: applicantMe });
    await openHub();
    expect(screen.getByTestId('profile.more.support')).toHaveTextContent(/Support/);
    await fireEvent.press(screen.getByTestId('profile.more.support'));
    expect(open).toHaveBeenCalledWith('mailto:support@apronhanger.work');
    open.mockRestore();
  });

  it('ends with the logo, the app name, the version and this year in the copyright', async () => {
    installJobsBackend({ me: applicantMe });
    await openHub();
    expect(screen.getByTestId('profile.about.logo')).toBeOnTheScreen();
    expect(screen.getByTestId('profile.version')).toHaveTextContent(
      `ApronHanger · Version ${Constants.expoConfig?.version ?? ''}`,
    );
    expect(screen.getByTestId('profile.copyright')).toHaveTextContent(
      `© ${new Date().getFullYear()} ApronHanger Technologies Pvt. Ltd.`,
    );
  });

  // Review of 6b83470 (bug 10): no browser or no mail app must not end in an unhandled error; the user is told.
  it('a link that cannot be opened says so instead of failing silently', async () => {
    jest.mocked(WebBrowser.openBrowserAsync).mockRejectedValueOnce(new Error('no browser'));
    const open = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('no mail app'));
    installJobsBackend({ me: applicantMe });
    await openHub();
    await fireEvent.press(screen.getByTestId('profile.more.privacy'));
    expect(await screen.findByText('Could not open the page. Please try again.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('profile.more.support'));
    expect(await screen.findByText('No mail app found. Write to support@apronhanger.work')).toBeOnTheScreen();
    open.mockRestore();
  });

  // Review of 6b83470 (UX 10): a guest must reach the privacy policy and terms (store review); the footer is gone from
  // the lists, so the guest Profile tab shows the same More list under the sign-in prompt.
  it('a guest sees the sign-in prompt and the same More list, with the version', async () => {
    installJobsBackend({});
    await renderRouter(appRoutes, { initialUrl: '/profile' });
    expect(await screen.findByTestId('profile.signin')).toBeOnTheScreen();
    const more = screen.getByTestId('profile.group.more');
    for (const id of ['about', 'conduct', 'privacy', 'terms', 'support'])
      expect(within(more).getByTestId(`profile.more.${id}`)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('profile.more.privacy'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith(PRIVACY_URL);
    expect(screen.getByTestId('profile.version')).toBeOnTheScreen();
  });

  it('the old page footer is gone from Profile', async () => {
    installJobsBackend({ me: applicantMe });
    await openHub();
    expect(screen.queryByTestId('profile.footer')).toBeNull();
  });
});
