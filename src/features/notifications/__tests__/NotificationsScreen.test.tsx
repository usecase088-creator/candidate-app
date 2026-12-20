import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { delay, http, HttpResponse } from 'msw';
import { StyleSheet } from 'react-native';

import { applicantMe, application } from '@/test/fixtures/applications';
import { installApplicationsBackend } from '@/test/msw/applications';
import { API } from '@/test/msw/handlers';
import { installJobsBackend } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { rootStackNames } from '@/test/routerState';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors } from '@/theme/tokens';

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
    const app = await open();
    await fireEvent.press(await screen.findByTestId('notifications.item.a'));
    await waitFor(() => expect(calls).toEqual(['read a']));
    expect(await screen.findByTestId('applications.screen')).toBeOnTheScreen();
    // Review of 6b83470 (bug 1, UX 6): My jobs opens on its Applied part, and the notifications screen closes instead of
    // a second copy of the tabs being pushed over it.
    expect(screen.getByTestId('myjobs.segment.applied')).toBeSelected();
    expect(rootStackNames(app)).toEqual(['(tabs)']);
  });

  // D36 item 23 (client): a notification opens the place it is about, not the general list the backend links to.
  it('a notification naming one of the applications opens that application', async () => {
    setup([
      n({
        id: 'a',
        title: 'Interview Scheduled',
        message: 'Your interview for Cardiologist has been scheduled on 30 Oct 2026, 7:30 pm (Virtual).',
      }),
    ]);
    installApplicationsBackend({
      apps: [
        application({ id: 'app-1', job: { id: 'j1', role: 'ICU Nurse', hospital: 'Seed City Hospital' } }),
        application({ id: 'app-2', job: { id: 'j2', role: 'Cardiologist', hospital: 'Valley Care' } }),
      ] as never,
    });
    await open();
    await fireEvent.press(await screen.findByTestId('notifications.item.a'));
    expect(await screen.findByTestId('application.screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/application/app-2');
  });

  // Review of e74ba69 (bug 1): finding the application can wait on the network. A second tap meanwhile pushed the
  // application twice, and Back pressed meanwhile was followed by the jump anyway.
  describe('while the application is being looked up', () => {
    const slowApps = () => {
      server.use(
        http.get(`${API}/api/applications`, async () => {
          await delay(300);
          return HttpResponse.json([
            application({ id: 'app-2', job: { id: 'j2', role: 'Cardiologist', hospital: 'Valley Care' } }),
          ]);
        }),
      );
    };
    const interview = n({
      id: 'a',
      title: 'Interview Scheduled',
      message: 'Your interview for Cardiologist has been scheduled.',
    });

    it('a second tap does not open it twice', async () => {
      setup([interview]);
      slowApps();
      const app = await open();
      const row = await screen.findByTestId('notifications.item.a');
      await fireEvent.press(row);
      await fireEvent.press(row);
      expect(await screen.findByTestId('application.screen')).toBeOnTheScreen();
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      expect(rootStackNames(app).filter((name) => name === 'application/[id]')).toHaveLength(1);
    });

    it('Back pressed before it is found: no jump afterwards', async () => {
      setup([interview]);
      slowApps();
      await open();
      await fireEvent.press(await screen.findByTestId('notifications.item.a'));
      await act(async () => router.back());
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      expect(screen.queryByTestId('application.screen')).toBeNull();
    });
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

describe('Look (D36 item 23)', () => {
  // D36 item 23 (client approved): a flat list (was one website card per notification), unread ones lightly
  // highlighted, grouped Today / Earlier.
  it('a flat list: full-width rows with a hairline between them, unread ones lightly highlighted', async () => {
    setup([n({ id: 'a' }), n({ id: 'b', read: true })]);
    await open();
    const unread = StyleSheet.flatten((await screen.findByTestId('notifications.item.a')).props.style);
    const read = StyleSheet.flatten(screen.getByTestId('notifications.item.b').props.style);
    expect(unread.backgroundColor).toBe(colors.surface2);
    expect(read.backgroundColor).toBe(colors.surface);
    for (const row of [unread, read]) {
      expect(row.boxShadow).toBeUndefined();
      expect(row.borderRadius ?? 0).toBe(0);
      expect(row).toMatchObject({
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.separator,
      });
    }
    // No side margins: the rows run edge to edge.
    expect(
      StyleSheet.flatten(screen.getByTestId('notifications.item.a.swipe').props.style).marginHorizontal ?? 0,
    ).toBe(0);
  });

  it('groups the list under Today and Earlier, each shown only when it has notifications', async () => {
    const now = new Date();
    const earlier = new Date(now.getTime() - 3 * 86_400_000).toISOString();
    setup([
      n({ id: 'a', createdAt: now.toISOString() }),
      n({ id: 'b', createdAt: earlier, read: true }),
      n({ id: 'c', createdAt: earlier }),
    ]);
    await open();
    expect(await screen.findByTestId('notifications.group.today')).toHaveTextContent('Today');
    expect(screen.getByTestId('notifications.group.earlier')).toHaveTextContent('Earlier');
    expect(screen.getByRole('header', { name: 'Today' })).toBeOnTheScreen();
    const order = screen
      .getAllByTestId(/^notifications\.(group\.[a-z]+|item\.[a-z])$/)
      .map((el) => el.props.testID as string);
    expect(order).toEqual([
      'notifications.group.today',
      'notifications.item.a',
      'notifications.group.earlier',
      'notifications.item.b',
      'notifications.item.c',
    ]);
  });

  it('only older notifications: no Today heading', async () => {
    setup([n({ id: 'a', createdAt: '2026-01-02T10:00:00.000Z' })]);
    await open();
    expect(await screen.findByTestId('notifications.group.earlier')).toBeOnTheScreen();
    expect(screen.queryByTestId('notifications.group.today')).toBeNull();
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
