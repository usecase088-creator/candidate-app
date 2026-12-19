// D36 items 1 and 3 (client approved 2026-12-20): the Profile tab is a short hub, like Zomato and District: photo, name
// and profile strength, then a menu. The full profile moved to a pushed "My profile" screen. The footer's links (About,
// Code of Conduct, Privacy, Terms, Support) sit at the end under "More", with the logo and the app version.
import Constants from 'expo-constants';
import { useFonts } from 'expo-font';
import * as WebBrowser from 'expo-web-browser';
import { fireEvent, screen, within } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { Linking } from 'react-native';

import { useSession } from '@/features/auth/sessionStore';
import { ABOUT_URL, CODE_OF_CONDUCT_URL, PRIVACY_URL, TERMS_URL } from '@/lib/site';
import { applicantMe } from '@/test/fixtures/applications';
import { API } from '@/test/msw/handlers';
import { installJobsBackend } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';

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

  it('Saved jobs opens the saved list', async () => {
    installJobsBackend({ me: applicantMe, saved: [] });
    await openHub();
    await fireEvent.press(screen.getByTestId('profile.saved'));
    expect(await screen.findByTestId('saved.screen')).toBeOnTheScreen();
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

  it('ends with the logo, the app name and the version', async () => {
    installJobsBackend({ me: applicantMe });
    await openHub();
    expect(screen.getByTestId('profile.about.logo')).toBeOnTheScreen();
    expect(screen.getByTestId('profile.version')).toHaveTextContent(
      `ApronHanger · Version ${Constants.expoConfig?.version ?? ''}`,
    );
  });

  it('the old page footer is gone from Profile', async () => {
    installJobsBackend({ me: applicantMe });
    await openHub();
    expect(screen.queryByTestId('profile.footer')).toBeNull();
  });
});
