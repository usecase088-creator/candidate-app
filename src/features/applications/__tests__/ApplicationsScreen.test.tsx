import { onlineManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import * as Network from 'expo-network';
import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { delay, http, HttpResponse } from 'msw';
import { StyleSheet } from 'react-native';

import { useSession } from '@/features/auth/sessionStore';
import { appQueryClient } from '@/lib/queryClient';
import { applied, documentsRequested, rejected, seededApplications } from '@/test/fixtures/applications';
import { installApplicationsBackend } from '@/test/msw/applications';
import { API } from '@/test/msw/handlers';
import { installJobsBackend } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { APPLICATIONS_KEY } from '../hooks/queryKeys';
import { APPLICATIONS_LIST_PROPS } from '../screens/ApplicationsScreen';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
// The one-time refresh-hint flag is a device file: the in-memory fake, reset by resetAppState.
jest.mock('expo-file-system', () => jest.requireActual('@/test/fakeFileSystem').fakeFileSystemModule);
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
  installJobsBackend({ jobs: [] });
});
afterEach(() => {
  jest
    .mocked(Network.getNetworkStateAsync)
    .mockResolvedValue({ isConnected: true, isInternetReachable: true } as never);
  onlineManager.setOnline(true);
});

const open = () => startSignedIn('/applications', 'applications.screen');
const tab = (name: string) =>
  screen.getByTestId(`applications.tab.${name.toLowerCase().replace(/\s+/g, '-')}`);

describe('My Applications: content (website wording)', () => {
  it('title, count, and the eight seeded rows, newest first', async () => {
    installApplicationsBackend({ apps: [...seededApplications] as never });
    await open();
    expect(await screen.findByRole('header', { name: 'My jobs' })).toBeOnTheScreen();
    expect(await screen.findByText('8 applications')).toBeOnTheScreen();
    for (const row of seededApplications)
      expect(screen.getByTestId(`application.row.${row.id}`)).toBeOnTheScreen();
  });

  it('client 2026-12-21: the list gets the one-time "Pull down to refresh" peek once the rows are on screen', async () => {
    const { resetRefreshHintForTests } = jest.requireActual<typeof import('@/components/ui/RefreshHint')>(
      '@/components/ui/RefreshHint',
    );
    resetRefreshHintForTests();
    installApplicationsBackend({ apps: [...seededApplications] as never });
    await open();
    await screen.findByText('8 applications');
    const caption = await screen.findByTestId('applications.hint.caption', { includeHiddenElements: true });
    expect(caption).toHaveTextContent('Pull down to refresh');
  });

  // D36 item 28 (client approved): no website "fetched at" time; pull down to refresh, as in other apps.
  it('shows no "fetched at" time next to the count', async () => {
    installApplicationsBackend({ apps: [applied] as never });
    await open();
    expect(await screen.findByTestId('applications.count')).toHaveTextContent('1 application');
    expect(screen.queryByTestId('applications.fetched')).toBeNull();
    expect(screen.queryByText(/fetched at/)).toBeNull();
  });

  it('D33: each application is its own website card (white, radius 16, faint edge, card shadow, 12 apart)', async () => {
    installApplicationsBackend({ apps: [applied] as never });
    await open();
    const card = StyleSheet.flatten((await screen.findByTestId(`application.row.${applied.id}`)).props.style);
    expect(card).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderColor: colors.cardEdge,
      boxShadow: shadows.card,
      marginHorizontal: spacing['4'],
      marginBottom: spacing['3'],
    });
  });

  it('says "1 application" for one', async () => {
    installApplicationsBackend({ apps: [applied] as never });
    await open();
    expect(await screen.findByText('1 application')).toBeOnTheScreen();
  });

  it('every row shows what the website shows: role, hospital · city, applied date, status, last update', async () => {
    installApplicationsBackend({ apps: [applied] as never });
    await open();
    const row = within(await screen.findByTestId(`application.row.${applied.id}`));
    expect(row.getByText('ICU Nurse')).toBeOnTheScreen();
    expect(row.getByText('Seed City Multispeciality Hospital\u00A0·\u00A0Kolkata')).toBeOnTheScreen();
    expect(row.getByText('Applied 25 Oct 2026')).toBeOnTheScreen();
    expect(row.getByLabelText('Status: Applied')).toBeOnTheScreen();
    expect(row.getByText('Application received by hospital')).toBeOnTheScreen();
  });
});

describe('My Applications: tabs', () => {
  // Review of 6b83470 (UX 5): inside My jobs, Interviews has its own part, so Applied drops the website's
  // "Interview Scheduled" tab (it disagreed with the Interviews count). The other eight website tabs stay.
  it('shows the website tabs except "Interview Scheduled" (My jobs → Interviews), each with its count', async () => {
    installApplicationsBackend({ apps: [...seededApplications] as never });
    await open();
    await screen.findByTestId(`application.row.${applied.id}`);
    expect(tab('All')).toHaveTextContent('All 8');
    expect(tab('Applied')).toHaveTextContent('Applied 1');
    expect(tab('Reviewed')).toHaveTextContent('Reviewed 0');
    expect(screen.queryByTestId('applications.tab.interview-scheduled')).toBeNull();
    expect(tab('Shortlisted')).toHaveTextContent('Shortlisted 0');
    expect(tab('Documents Requested')).toHaveTextContent('Documents Requested 1');
    expect(tab('Offer Sent')).toHaveTextContent('Offer Sent 1');
    expect(tab('Rejected')).toHaveTextContent('Rejected 1');
    expect(tab('Joined')).toHaveTextContent('Joined 0');
  });

  it('a tab shows only its applications, and All brings them back', async () => {
    installApplicationsBackend({ apps: [...seededApplications] as never });
    await open();
    await screen.findByTestId(`application.row.${applied.id}`);
    await fireEvent.press(tab('Offer Sent'));
    expect(screen.queryByTestId(`application.row.${applied.id}`)).not.toBeOnTheScreen();
    expect(tab('Offer Sent').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(tab('All'));
    expect(screen.getByTestId(`application.row.${applied.id}`)).toBeOnTheScreen();
  });

  // Was the website's "No applications yet" (the website shows it on an empty tab too). Changed on purpose after the
  // client-eye review of e74ba69: with applications in other tabs that text is wrong; see the test below.
  it('a tab with nothing in it says so for that status', async () => {
    installApplicationsBackend({ apps: [applied] as never });
    await open();
    await screen.findByTestId(`application.row.${applied.id}`);
    await fireEvent.press(tab('Joined'));
    expect(await screen.findByText('Nothing in Joined')).toBeOnTheScreen();
    expect(screen.queryByText('No applications yet')).toBeNull();
  });

  it('tabs: tablist; the active tab sits on the gliding brand pill (brand label, white count), the others muted', async () => {
    installApplicationsBackend({ apps: [...seededApplications] as never });
    await open();
    await screen.findByTestId(`application.row.${applied.id}`);
    expect(screen.getByTestId('applications.tabs')).toHaveProp('accessibilityRole', 'tablist');
    const all = tab('All');
    const applied1 = tab('Applied');
    expect(all).toHaveProp('accessibilityRole', 'tab');
    expect(screen.getByTestId('applications.tabs.pill')).toBeOnTheScreen();
    expect(StyleSheet.flatten(screen.getByTestId('applications.tabs.pill').props.style)).toMatchObject({
      backgroundColor: colors.brandSoft,
      borderRadius: radius.full,
    });
    expect(StyleSheet.flatten(all.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(StyleSheet.flatten(screen.getByTestId('applications.tab.all.label').props.style)).toMatchObject({
      color: colors.brandText,
    });
    expect(
      StyleSheet.flatten(screen.getByTestId('applications.tab.applied.label').props.style),
    ).toMatchObject({
      color: colors.mutedForeground,
    });
    expect(StyleSheet.flatten(screen.getByTestId('applications.tab.all.count').props.style)).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.full,
    });
    expect(
      StyleSheet.flatten(screen.getByTestId('applications.tab.applied.count').props.style),
    ).toMatchObject({
      backgroundColor: colors.muted,
    });
    // The rail keeps the website's hairline under all tabs.
    expect(StyleSheet.flatten(screen.getByTestId('applications.tabs').props.style)).toMatchObject({
      borderBottomColor: colors.separator,
    });
    await fireEvent.press(applied1);
    expect(
      StyleSheet.flatten(screen.getByTestId('applications.tab.applied.label').props.style),
    ).toMatchObject({ color: colors.brandText });
    expect(tab('All').props.accessibilityState.selected).toBe(false);
  });

  // Client review 2026-12-12: the last visible tab was cut mid-word with no hint that the row scrolls.
  it('a fade at the right edge of the tabs shows the row scrolls sideways (hidden from screen readers)', async () => {
    installApplicationsBackend({ apps: [...seededApplications] as never });
    await open();
    await screen.findByTestId(`application.row.${applied.id}`);
    const fade = screen.getByTestId('applications.tabs.fade', { includeHiddenElements: true });
    expect(fade.props.pointerEvents).toBe('none');
    expect(fade).toHaveProp('importantForAccessibility', 'no-hide-descendants');
  });

  it('every tab has a spoken label with its count', async () => {
    installApplicationsBackend({ apps: [...seededApplications] as never });
    await open();
    await screen.findByTestId(`application.row.${applied.id}`);
    expect(screen.getByLabelText('Documents Requested, 1')).toBeOnTheScreen();
  });
});

describe('My Applications: empty, loading, error, offline', () => {
  it('no applications: the website empty state and a way to browse', async () => {
    installApplicationsBackend({ apps: [] });
    await open();
    expect(await screen.findByText('No applications yet')).toBeOnTheScreen();
    expect(
      screen.getByText('Start applying to opportunities and track your progress here.'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('applications.empty.action'));
    expect(await screen.findByTestId('home.screen')).toBeOnTheScreen();
  });

  // Client-eye review of e74ba69: "says 9 applications, I tap Reviewed and it says No applications yet + Browse
  // opportunities?". An empty status tab names the status and leads back to All.
  it('applications, but none in the chosen status: says so for that status, with a way back to All', async () => {
    installApplicationsBackend({ apps: [applied] as never });
    await open();
    await screen.findByTestId('applications.row.0');
    await fireEvent.press(screen.getByTestId('applications.tab.reviewed'));
    const empty = await screen.findByTestId('applications.tabEmpty');
    expect(within(empty).getByText('Nothing in Reviewed')).toBeOnTheScreen();
    expect(screen.queryByText('No applications yet')).toBeNull();
    await fireEvent.press(screen.getByTestId('applications.tabEmpty.action'));
    expect(await screen.findByTestId('applications.row.0')).toBeOnTheScreen();
    expect(screen.getByTestId('applications.tab.all').props.accessibilityState.selected).toBe(true);
  });

  it('shows placeholder cards while loading', async () => {
    installApplicationsBackend({ apps: [applied] as never });
    server.use(
      http.get(`${API}/api/applications`, async () => {
        await delay(300);
        return HttpResponse.json([applied]);
      }),
    );
    await open();
    expect(await screen.findByTestId('applications.loading')).toBeOnTheScreen();
    // Review D35 (#17): the count line and the tab rail are held while loading, so the cards do not jump down.
    expect(screen.getByTestId('applications.count.loading')).toBeOnTheScreen();
    expect(screen.getByTestId('applications.tabs.loading')).toBeOnTheScreen();
    expect(await screen.findByTestId(`application.row.${applied.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId('applications.tabs.loading')).not.toBeOnTheScreen();
  });

  // Review D35 (#16): the tabs stay under the header while the list scrolls (they sit outside the list).
  it('the count and tabs stay put above the scrolling list', async () => {
    installApplicationsBackend({ apps: [applied] as never });
    await open();
    await screen.findByTestId(`application.row.${applied.id}`);
    expect(within(screen.getByTestId('applications.list')).queryByTestId('applications.tabs')).toBeNull();
    expect(screen.getByTestId('applications.header')).toBeOnTheScreen();
  });

  it('a failed load shows Try Again (the website only has this on this screen too), and Try Again loads the list', async () => {
    installApplicationsBackend({ apps: [applied] as never });
    let calls = 0;
    server.use(
      http.get(`${API}/api/applications`, () =>
        ++calls === 1 ? HttpResponse.json({ error: 'boom' }, { status: 500 }) : HttpResponse.json([applied]),
      ),
    );
    await open();
    expect(await screen.findByTestId('applications.error')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Try Again'));
    expect(await screen.findByTestId(`application.row.${applied.id}`)).toBeOnTheScreen();
  });

  it('offline: a clear message instead of a spinner for ever', async () => {
    jest
      .mocked(Network.getNetworkStateAsync)
      .mockResolvedValue({ isConnected: false, isInternetReachable: false } as never);
    installApplicationsBackend({ apps: [applied] as never });
    await open();
    await act(async () => onlineManager.setOnline(false));
    expect(await screen.findByTestId('applications.offline')).toBeOnTheScreen();
  });

  it('a new application shows at the top: the list does not hold the old position (found on the phone)', () => {
    // FlashList keeps the visible rows in place when a row is added above them, which pushed a freshly submitted
    // application out of sight on the phone. This screen must show the newest application first, so that is off.
    expect(APPLICATIONS_LIST_PROPS.maintainVisibleContentPosition).toEqual({ disabled: true });
  });

  it('pull to refresh loads the list again', async () => {
    const backend = installApplicationsBackend({ apps: [applied] as never });
    await open();
    await screen.findByTestId(`application.row.${applied.id}`);
    const before = backend.calls.filter((c) => c === 'GET /api/applications').length;
    const list = screen.getByTestId('applications.list');
    await act(async () => {
      list.props.refreshControl.props.onRefresh();
    });
    await waitFor(() =>
      expect(backend.calls.filter((c) => c === 'GET /api/applications').length).toBe(before + 1),
    );
  });
});

describe('My Applications: opening an application and signing out', () => {
  it('tapping a row opens that application', async () => {
    installApplicationsBackend({ apps: [documentsRequested, rejected] as never });
    await open();
    await fireEvent.press(await screen.findByTestId(`application.row.${documentsRequested.id}`));
    expect(await screen.findByTestId('application.screen')).toBeOnTheScreen();
  });

  it('sign-out clears the applications, so the next user never sees them', async () => {
    installApplicationsBackend({ apps: [applied] as never });
    await open();
    await screen.findByTestId(`application.row.${applied.id}`);
    expect(appQueryClient.getQueryData(APPLICATIONS_KEY)).toBeDefined();
    await act(async () => useSession.getState().signOut('user'));
    expect(appQueryClient.getQueryData(APPLICATIONS_KEY)).toBeUndefined();
  });
});
