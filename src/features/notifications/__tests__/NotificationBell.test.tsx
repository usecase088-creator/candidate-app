import { useFonts } from 'expo-font';
import { fireEvent, screen } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { StyleSheet } from 'react-native';

import { applicantMe } from '@/test/fixtures/applications';
import { API } from '@/test/msw/handlers';
import { installJobsBackend } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, hero } from '@/theme/tokens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

const item = (id: string, read: boolean) => ({
  id,
  title: 'Interview scheduled',
  message: 'Your interview is on Friday.',
  read,
  link: '/applications',
  createdAt: '2026-10-20T10:00:00.000Z',
});

function setup(unread: number) {
  installJobsBackend({ me: applicantMe });
  const items = [...Array.from({ length: unread }, (_, i) => item(`u${i}`, false)), item('r', true)];
  server.use(
    http.get(`${API}/api/notifications`, () => HttpResponse.json({ data: items, unreadCount: unread })),
  );
}

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

describe('Notification bell in the top bar', () => {
  it.each([
    ['/', 'home.screen', 'home.greeting.bell'],
    ['/search', 'search.screen', 'topbar.notifications'],
    ['/applications', 'applications.screen', 'topbar.notifications'],
    ['/profile', 'profile.screen', 'topbar.notifications'],
  ])('is on the %s tab', async (path, screenId, bell) => {
    setup(0);
    await startSignedIn(path, screenId);
    // Client 2026-12-21: Home has no top bar; its hero carries the bell.
    expect(await screen.findByTestId(bell)).toBeOnTheScreen();
  });

  it('shows the unread count and says it to screen readers', async () => {
    setup(3);
    await startSignedIn('/search', 'search.screen');
    expect(await screen.findByTestId('topbar.notifications.count')).toHaveTextContent('3');
    expect(screen.getByTestId('topbar.notifications')).toHaveProp(
      'accessibilityLabel',
      'Notifications, 3 unread',
    );
  });

  it('on the blue Home hero the count is blue on white (a blue badge vanished into the blue)', async () => {
    setup(3);
    await startSignedIn('/', 'home.screen');
    expect(await screen.findByTestId('home.greeting.bell.badge')).toHaveStyle({ backgroundColor: hero.ink });
    expect(screen.getByTestId('home.greeting.bell.count')).toHaveStyle({ color: colors.brand });
  });

  it('D32: the badge is brand, not red', async () => {
    setup(3);
    await startSignedIn('/search', 'search.screen');
    expect(await screen.findByTestId('topbar.notifications.badge')).toHaveStyle({
      backgroundColor: colors.brand,
    });
  });

  // Client review 2026-12-12 (x01, x06): the digit was cut inside the 18-pt dot (Android font padding in a fixed height).
  // Round 2 (x06): a minHeight badge became a tall blob over half the bell at font scale 2. Now a fixed 18-pt dot whose
  // digit never scales and whose line fits inside the ring; only the width grows (two digits, "99+").
  it('the badge is a fixed 18-pt dot that only grows sideways, with a digit that fits inside it', async () => {
    setup(3);
    await startSignedIn('/search', 'search.screen');
    const badge = StyleSheet.flatten((await screen.findByTestId('topbar.notifications.badge')).props.style);
    expect(badge.height).toBe(18);
    expect(badge.minWidth).toBe(18);
    expect(badge.minHeight).toBeUndefined();
    const count = screen.getByTestId('topbar.notifications.count');
    expect(count).toHaveProp('allowFontScaling', false);
    const text = StyleSheet.flatten(count.props.style);
    expect(text).toMatchObject({ includeFontPadding: false });
    expect(text.lineHeight as number).toBeLessThanOrEqual(18 - 2 * (badge.borderWidth as number));
  });

  // Client review round 3 (website NotificationsMenu.tsx:82-87): a muted 16-18 pt bell inside a 36-pt round bordered
  // button on the surface colour, not a bare black 24-pt bell. The touch area stays 44 pt.
  it('draws the bell muted inside a 36-pt round bordered button, badge on its corner', async () => {
    setup(3);
    await startSignedIn('/search', 'search.screen');
    const ring = await screen.findByTestId('topbar.notifications.ring');
    expect(StyleSheet.flatten(ring.props.style)).toMatchObject({
      width: 36,
      height: 36,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    });
    expect(screen.getByTestId('topbar.notifications.icon')).toHaveProp('tintColor', colors.mutedForeground);
    expect(
      StyleSheet.flatten(screen.getByTestId('topbar.notifications').props.style).minWidth,
    ).toBeGreaterThanOrEqual(44);
    // The badge sits on the ring's corner, so it is a child of the ring. It waits for the count query (the ring
    // renders first), so find it instead of reading it at once: under load the count arrived later and this raced.
    expect(ring).toContainElement(await screen.findByTestId('topbar.notifications.badge'));
  });

  it('caps a big count at 99+', async () => {
    setup(120);
    await startSignedIn('/search', 'search.screen');
    expect(await screen.findByTestId('topbar.notifications.count')).toHaveTextContent('99+');
  });

  it('has no count when everything is read', async () => {
    setup(0);
    await startSignedIn('/search', 'search.screen');
    expect(await screen.findByTestId('topbar.notifications')).toHaveProp(
      'accessibilityLabel',
      'Notifications',
    );
    expect(screen.queryByTestId('topbar.notifications.count')).toBeNull();
  });

  it('still works as a plain bell when the count cannot be loaded', async () => {
    installJobsBackend({ me: applicantMe });
    server.use(
      http.get(`${API}/api/notifications`, () => HttpResponse.json({ error: 'x' }, { status: 500 })),
    );
    await startSignedIn('/search', 'search.screen');
    await fireEvent.press(await screen.findByTestId('topbar.notifications'));
    expect(await screen.findByTestId('notifications.screen')).toBeOnTheScreen();
  });

  it('opens the notifications list', async () => {
    setup(1);
    await startSignedIn('/applications', 'applications.screen');
    await fireEvent.press(await screen.findByTestId('topbar.notifications'));
    expect(await screen.findByTestId('notifications.screen')).toBeOnTheScreen();
  });

  it('the Profile tab no longer has its own Notifications button', async () => {
    setup(1);
    await startSignedIn('/profile', 'profile.screen');
    await screen.findByTestId('topbar.notifications');
    expect(screen.queryByTestId('profile.notifications')).toBeNull();
  });
});
