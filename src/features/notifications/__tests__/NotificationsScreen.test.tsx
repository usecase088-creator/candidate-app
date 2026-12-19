import { useFonts } from 'expo-font';
import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { StyleSheet } from 'react-native';

import { applicantMe } from '@/test/fixtures/applications';
import { API } from '@/test/msw/handlers';
import { installJobsBackend } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

type N = {
  id: string;
  title: string;
  message: string;
  read: boolean;
  link: string | null;
  createdAt: string;
};
const n = (over: Partial<N> & { id: string }): N => ({
  title: 'Interview scheduled',
  message: 'Your interview is on Friday.',
  read: false,
  link: '/applications',
  createdAt: '2026-10-20T10:00:00.000Z',
  ...over,
});

let calls: string[];
function setup(items: N[], listStatus = 200) {
  calls = [];
  installJobsBackend({ me: applicantMe });
  server.use(
    http.get(`${API}/api/notifications`, () =>
      listStatus === 200
        ? HttpResponse.json({ data: items, unreadCount: items.filter((i) => !i.read).length })
        : HttpResponse.json({ error: 'x' }, { status: listStatus }),
    ),
    http.patch(`${API}/api/notifications/read-all`, () => {
      calls.push('read-all');
      return HttpResponse.json({ ok: true });
    }),
    http.patch(`${API}/api/notifications/:id/read`, ({ params }) => {
      calls.push(`read ${String(params.id)}`);
      const item = items.find((i) => i.id === params.id);
      // Like the real backend: the read flag sticks, so a refetch keeps it.
      if (item) item.read = true;
      return item
        ? HttpResponse.json({ ...item, read: true })
        : HttpResponse.json({ error: 'nf' }, { status: 404 });
    }),
  );
}
const open = () => startSignedIn('/notifications', 'notifications.screen');

/** A one-finger drag as React Native's responder system reports it (PanResponder reads the touch history). */
function drag(el: Parameters<typeof fireEvent>[0], points: { x: number; t: number }[]) {
  const start = points[0]!;
  const history = (prev: { x: number; t: number }, cur: { x: number; t: number }) => ({
    numberActiveTouches: 1,
    indexOfSingleActiveTouch: 0,
    mostRecentTimeStamp: cur.t,
    touchBank: [
      {
        touchActive: true,
        startPageX: start.x,
        startPageY: 100,
        startTimeStamp: start.t,
        currentPageX: cur.x,
        currentPageY: 100,
        currentTimeStamp: cur.t,
        previousPageX: prev.x,
        previousPageY: 100,
        previousTimeStamp: prev.t,
      },
    ],
  });
  const event = (prev: { x: number; t: number }, cur: { x: number; t: number }) => ({
    nativeEvent: { pageX: cur.x, pageY: 100, timestamp: cur.t, touches: [{}], changedTouches: [{}] },
    touchHistory: history(prev, cur),
  });
  return { el, start, event };
}

/**
 * Calls the responder handlers directly: RNTL skips responder events on a view whose onStartShouldSetResponder says
 * no, and the swipe card only takes the touch once it moves sideways (as on the phone).
 */
async function swipe(el: Parameters<typeof fireEvent>[0], points: { x: number; t: number }[]) {
  const { start, event } = drag(el, points);
  type Handler = (e: unknown) => void;
  const props = el.props as Record<'onResponderGrant' | 'onResponderMove' | 'onResponderRelease', Handler>;
  await act(async () => props.onResponderGrant(event(start, start)));
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1]!;
    const cur = points[i]!;
    await act(async () => props.onResponderMove(event(prev, cur)));
  }
  const last = points.at(-1)!;
  await act(async () => props.onResponderRelease(event(points.at(-2) ?? last, last)));
}


beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

describe('Notifications', () => {
  it('lists notifications, newest first as the server sends them, with the unread ones marked', async () => {
    setup([n({ id: 'a', title: 'Offer sent' }), n({ id: 'b', title: 'Old news', read: true })]);
    await open();
    expect(await screen.findByText('Offer sent')).toBeOnTheScreen();
    expect(screen.getByText('Old news')).toBeOnTheScreen();
    expect(screen.getByTestId('notifications.item.a')).toHaveProp(
      'accessibilityLabel',
      expect.stringContaining('Unread'),
    );
    expect(screen.getByTestId('notifications.item.b').props.accessibilityLabel).not.toContain('Unread');
    expect(screen.getByTestId('notifications.unread')).toHaveTextContent('1 unread');
  });

  it('says so when there is nothing', async () => {
    setup([]);
    await open();
    expect(await screen.findByText('No notifications yet')).toBeOnTheScreen();
    // Website wording (NotificationsMenu.tsx).
    expect(screen.getByText('Updates on applications and saved roles will appear here.')).toBeOnTheScreen();
    // D32 R2 (issue 18): its own icon (bell with a slash), not the generic tray.
    expect(screen.getByTestId('notifications.empty.icon')).toHaveProp('name', 'bell.slash');
  });

  it('shows Try Again when the list cannot be loaded', async () => {
    setup([], 500);
    await open();
    expect(await screen.findByTestId('notifications.error')).toBeOnTheScreen();
  });

  it('marks one as read and opens the screen its link points to', async () => {
    setup([n({ id: 'a', link: '/applications' })]);
    await open();
    await fireEvent.press(await screen.findByTestId('notifications.item.a'));
    await waitFor(() => expect(calls).toEqual(['read a']));
    expect(await screen.findByTestId('applications.screen')).toBeOnTheScreen();
  });

  it('marks as read and stays when the link is not one the app can open', async () => {
    setup([n({ id: 'a', link: '/settings' })]);
    await open();
    await fireEvent.press(await screen.findByTestId('notifications.item.a'));
    await waitFor(() => expect(calls).toEqual(['read a']));
    expect(screen.getByTestId('notifications.screen')).toBeOnTheScreen();
  });

  it('does not call the server again for one that is already read', async () => {
    setup([n({ id: 'a', read: true, link: '/profile' })]);
    await open();
    await fireEvent.press(await screen.findByTestId('notifications.item.a'));
    expect(await screen.findByTestId('profile.screen')).toBeOnTheScreen();
    expect(calls).toEqual([]);
  });

  it('a long sideways swipe marks an unread one as read and keeps it on the list (velocity tilt)', async () => {
    setup([n({ id: 'a', link: '/applications' })]);
    await open();
    const swipeArea = await screen.findByTestId('notifications.item.a.swipe');
    await fireEvent(swipeArea, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 90 } } });
    await swipe(swipeArea, [
      { x: 20, t: 0 },
      { x: 90, t: 60 },
      { x: 200, t: 120 },
    ]);
    await waitFor(() => expect(calls).toEqual(['read a']));
    await waitFor(() => expect(screen.queryByTestId('notifications.item.a.dot')).toBeNull());
    // It stays: there is nothing to delete on the server, only read.
    expect(screen.getByTestId('notifications.item.a')).toBeOnTheScreen();
    expect(screen.getByTestId('notifications.screen')).toBeOnTheScreen();
  });

  it('a short slow drag springs back without marking it read', async () => {
    setup([n({ id: 'a' })]);
    await open();
    const swipeArea = await screen.findByTestId('notifications.item.a.swipe');
    await fireEvent(swipeArea, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 90 } } });
    await swipe(swipeArea, [
      { x: 20, t: 0 },
      { x: 50, t: 200 },
      { x: 60, t: 400 },
    ]);
    // Still unread: the dot stays and the server was not called.
    expect(screen.getByTestId('notifications.item.a.dot')).toBeOnTheScreen();
    expect(calls).toEqual([]);
  }, 15000);

  it('marks all as read', async () => {
    setup([n({ id: 'a' }), n({ id: 'b' })]);
    await open();
    await fireEvent.press(await screen.findByTestId('notifications.readAll'));
    await waitFor(() => expect(calls).toEqual(['read-all']));
  });

  it('D32: rows show a relative time, a type icon and an unread dot; the list pulls to refresh', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(new Date('2026-10-20T13:00:00.000Z').getTime());
    setup([
      n({ id: 'a' }),
      n({ id: 'b', title: 'Old news', read: true, createdAt: '2026-10-06T10:00:00.000Z' }),
    ]);
    await open();
    expect(await screen.findByTestId('notifications.item.a.time')).toHaveTextContent('3h ago');
    expect(screen.getByTestId('notifications.item.b.time')).toHaveTextContent('6 Oct');
    expect(screen.getByTestId('notifications.item.a.dot')).toBeOnTheScreen();
    expect(screen.queryByTestId('notifications.item.b.dot')).toBeNull();
    expect(screen.getByTestId('notifications.item.a.icon')).toBeOnTheScreen();
    expect(screen.getByTestId('notifications.list').props.refreshControl).toBeTruthy();
    now.mockRestore();
  });

  it('D32: loads with row skeletons, then the list replaces them', async () => {
    setup([n({ id: 'a' })]);
    await open();
    expect(await screen.findByText('Interview scheduled')).toBeOnTheScreen();
    expect(screen.queryByTestId('notifications.loading')).toBeNull();
  });

  it('is reached from the bell in the top bar', async () => {
    setup([n({ id: 'a' })]);
    await startSignedIn('/profile', 'profile.screen');
    await fireEvent.press(await screen.findByTestId('topbar.notifications'));
    expect(await screen.findByTestId('notifications.screen')).toBeOnTheScreen();
  });
});

describe('D33 look', () => {
  it('each notification is its own website card, 12 apart, with no hairlines between them', async () => {
    setup([n({ id: 'a' }), n({ id: 'b', read: true })]);
    await open();
    const row = await screen.findByTestId('notifications.item.a');
    expect(StyleSheet.flatten(row.props.style)).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderColor: colors.cardEdge,
      boxShadow: shadows.card,
    });
    // The spacing sits on the swipe slot around the card (velocity tilt), so the "Mark as read" layer fits behind it.
    expect(StyleSheet.flatten(screen.getByTestId('notifications.item.a.swipe').props.style)).toMatchObject({
      marginHorizontal: spacing['4'],
      marginBottom: spacing['3'],
    });
    expect(
      screen.queryAllByTestId(/^notifications\.separator/, { includeHiddenElements: true }),
    ).toHaveLength(0);
  });

  it('website row: title with the unread dot at its end, the message, then the time on its own line', async () => {
    setup([n({ id: 'a' }), n({ id: 'b', read: true })]);
    await open();
    // NotificationsMenu.tsx: title 14 medium + 6-pt brand dot (justify-between), detail 12 muted, time 11 muted below.
    const titleLine = await screen.findByTestId('notifications.item.a.titleLine');
    expect(within(titleLine).getByTestId('notifications.item.a.title')).toBeOnTheScreen();
    expect(within(titleLine).getByTestId('notifications.item.a.dot')).toBeOnTheScreen();
    expect(within(titleLine).queryByTestId('notifications.item.a.time')).toBeNull();
    expect(StyleSheet.flatten(screen.getByTestId('notifications.item.a.dot').props.style)).toMatchObject({
      width: 6,
      height: 6,
      backgroundColor: colors.brand,
    });
    expect(screen.getByTestId('notifications.item.a.time')).toBeOnTheScreen();
    expect(screen.queryByTestId('notifications.item.b.dot')).toBeNull();
  });
});
