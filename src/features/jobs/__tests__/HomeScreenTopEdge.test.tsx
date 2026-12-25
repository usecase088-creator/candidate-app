// Client-eye review 2026-12-25 of D37 (Home paints from y=0, no header), checked on a Realme (Android 16): the pinned
// search bar and the refresh hint sat under the clock, the status bar icons were not guaranteed light on the navy
// hero, the hero grew when the jobs landed, the pill hint was cut ("Try 'Consultant Cardiologist in K…"), and pull to
// refresh left the insights stale. Every test here starts the real app with a 47-pt status bar.
import { useFonts } from 'expo-font';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { delay, http, HttpResponse } from 'msw';
import { Dimensions, StyleSheet } from 'react-native';

import { resetRefreshHintForTests } from '@/components/ui/RefreshHint';
import { useDrawerStore } from '@/features/navigation/drawerStore';
import { appRoutes } from '@/test/appRoutes';
import { resetFakeFiles } from '@/test/fakeFileSystem';
import { API } from '@/test/msw/handlers';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, hero, spacing } from '@/theme/tokens';

import { hintMaxChars } from '../logic/searchHints';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
// The once-per-device refresh-hint flag lives in a file: the fake file system, reset before each test.
jest.mock('expo-file-system', () => jest.requireActual('@/test/fakeFileSystem').fakeFileSystemModule);
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

const STATUS_BAR = 47;
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 0, left: 0, right: 0 }),
}));

// React Native's StatusBar renders nothing; this stand-in keeps its props stack (one entry per mounted StatusBar,
// updated in place, the last one wins) so the tests can read the style the phone would show.
type BarEntry = { style: string | undefined };
jest.mock('expo-status-bar', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const stack: BarEntry[] = [];
  const StatusBar = ({ style }: { style?: string }) => {
    const entry = React.useRef<BarEntry>({ style });
    entry.current.style = style;
    React.useEffect(() => {
      const e = entry.current;
      stack.push(e);
      return () => {
        stack.splice(stack.indexOf(e), 1);
      };
    }, []);
    return null;
  };
  return { ...jest.requireActual('expo-status-bar'), StatusBar, __stack: stack };
});
const statusBarStyle = () => {
  const { __stack } = jest.requireMock<{ __stack: BarEntry[] }>('expo-status-bar');
  return __stack[__stack.length - 1]?.style;
};

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
const hidden = { includeHiddenElements: true } as const;
let dimensions: jest.SpyInstance | undefined;
const atWindow = (width: number, fontScale = 1) => {
  dimensions = jest
    .spyOn(Dimensions, 'get')
    .mockImplementation(() => ({ width, height: 844, scale: 3, fontScale }));
};

const nurse = makeJob({ id: 'n1', role: 'Staff Nurse', hospital: 'Seed City Hospital', hospitalId: 'h-seed', city: 'Kolkata', postedOn: null });
const doctor = makeJob({ id: 'd1', role: 'Cardiologist', hospital: 'Valley Care', hospitalId: 'h-valley', city: 'Bengaluru', postedDays: 3, postedOn: null });

beforeEach(async () => {
  resetAppState();
  // The previous test's refresh hint may still be writing its once-per-device flag: let it land, then start clean.
  await new Promise((resolve) => setImmediate(resolve));
  resetFakeFiles();
  resetRefreshHintForTests();
  atWindow(390);
  jest.mocked(useFonts).mockReturnValue([true, null]);
});
afterEach(() => {
  dimensions?.mockRestore();
  dimensions = undefined;
});

const home = () => startSignedIn('/', 'home.screen');
const guestHome = async () => {
  await renderRouter(appRoutes, { initialUrl: '/' });
  await screen.findByTestId('home.screen');
};
const scrollTo = (y: number) =>
  fireEvent.scroll(screen.getByTestId('home.list'), {
    nativeEvent: {
      contentOffset: { x: 0, y },
      contentSize: { width: 390, height: 4000 },
      layoutMeasurement: { width: 390, height: 800 },
    },
  });
const heroMeasured = (height: number) =>
  fireEvent(screen.getByTestId('home.hero.wrap'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } });

describe('Home: the pinned search bar clears the status bar (item 1)', () => {
  it('scrolled into the jobs, the white bar pads by the status bar height, so the pill is not under the clock', async () => {
    installJobsBackend({ jobs: [nurse, doctor] });
    await home();
    await screen.findByTestId('job.card.n1');
    await scrollTo(3000);
    const bar = await screen.findByTestId('home.sticky');
    expect(flat(bar.props.style).paddingTop).toBe(STATUS_BAR + spacing['2']);
    expect(within(bar).getByTestId('home.sticky.search')).toBeOnTheScreen();
  });
});

describe('Home: status bar icons with the menu open', () => {
  it('dark while the white menu covers the clock, light again when it closes', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    await act(async () => useDrawerStore.setState({ open: true }));
    expect(statusBarStyle()).toBe('dark');
    await act(async () => useDrawerStore.setState({ open: false }));
    expect(statusBarStyle()).toBe('light');
  });
});

// Seen on the phone 2026-12-25: between the hero leaving and the search bar pinning, card titles ran under the clock.
// Raj's header check the same day: over the hero too (headline, search pill, menu button slid under the clock), so the
// strip is there from the first few points of scroll: navy over the hero, the page colour after it.
describe('Home: nothing shows through behind the clock', () => {
  const strip = () => screen.queryByTestId('home.statusBackdrop', hidden);
  const loaded = async () => {
    installJobsBackend({ jobs: [nurse, doctor] });
    await home();
    await screen.findByTestId('job.card.n1');
    await heroMeasured(420);
  };

  it('at rest the hero is whole: no strip over its gradient', async () => {
    await loaded();
    expect(strip()).toBeNull();
    // The hero's own top padding: nothing has reached the clock yet.
    await scrollTo(spacing['2']);
    expect(strip()).toBeNull();
  });

  it('scrolled a little, a navy strip as tall as the status bar covers what slides under the clock', async () => {
    await loaded();
    await scrollTo(spacing['2'] + 1);
    await waitFor(() => expect(strip()).not.toBeNull());
    expect(flat(strip()?.props.style)).toMatchObject({
      position: 'absolute',
      top: 0,
      height: STATUS_BAR,
      backgroundColor: hero.base.colors[0],
    });
    expect(strip()).toHaveProp('pointerEvents', 'none');
    expect(statusBarStyle()).toBe('light');
  });

  it('the page colour once the hero is gone, navy again on the way up, none at the top', async () => {
    await loaded();
    await scrollTo(420 - STATUS_BAR + 1);
    await waitFor(() => expect(flat(strip()?.props.style).backgroundColor).toBe(colors.background));
    expect(flat(strip()?.props.style).height).toBe(STATUS_BAR);
    await scrollTo(200);
    await waitFor(() => expect(flat(strip()?.props.style).backgroundColor).toBe(hero.base.colors[0]));
    await scrollTo(0);
    await waitFor(() => expect(strip()).toBeNull());
  });
});

describe('Home: status bar icons (item 2)', () => {
  it('on the navy hero the icons are light although the other three tabs mounted after Home', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    expect(statusBarStyle()).toBe('light');
  });

  it('dark once the hero has scrolled out from behind the status bar, light again at the top', async () => {
    installJobsBackend({ jobs: [nurse, doctor] });
    await home();
    await screen.findByTestId('job.card.n1');
    await heroMeasured(420);
    await scrollTo(420 - STATUS_BAR + 1);
    await waitFor(() => expect(statusBarStyle()).toBe('dark'));
    await scrollTo(420 - STATUS_BAR - 1);
    await waitFor(() => expect(statusBarStyle()).toBe('light'));
    // The white pinned bar: dark too.
    await scrollTo(3000);
    await screen.findByTestId('home.sticky');
    expect(statusBarStyle()).toBe('dark');
  });

  it('dark on the other tabs, light again back on Home', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    await fireEvent.press(screen.getByTestId('tabs.search'));
    await screen.findByTestId('search.screen');
    await waitFor(() => expect(statusBarStyle()).toBe('dark'));
    await fireEvent.press(screen.getByTestId('tabs.home'));
    await waitFor(() => expect(statusBarStyle()).toBe('light'));
  });
});

describe('Home: the refresh hint (item 3)', () => {
  it('its band and caption clear the status bar on Home (no header above the list)', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    const caption = await screen.findByTestId('home.list.hint.caption', hidden);
    expect(flat(caption.props.style).top).toBe(STATUS_BAR + spacing['2']);
    expect(flat(screen.getByTestId('home.list.hint.band', hidden).props.style).top).toBe(STATUS_BAR);
  });
});

describe('Home: the hero while the jobs load (item 5)', () => {
  it('keeps the Popular row as chip skeletons and shows a fixed hint in the pill, then the real ones', async () => {
    installJobsBackend({ jobs: [nurse, doctor] });
    server.use(
      http.get(`${API}/api/jobs`, async () => {
        await delay(300);
        return HttpResponse.json([nurse, doctor]);
      }),
    );
    await guestHome();
    expect(screen.getByTestId('home.hero.popular.skeleton', hidden)).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^home\.hero\.popular\.skeleton\.\d$/, hidden)).toHaveLength(3);
    expect(screen.getByTestId('home.search.hint.text', hidden)).toHaveTextContent("Try 'Staff Nurse in Bengaluru'");
    await screen.findByTestId('job.card.n1');
    expect(screen.queryByTestId('home.hero.popular.skeleton', hidden)).toBeNull();
    expect(screen.getAllByTestId(/^home\.hero\.popular\.\d$/)).toHaveLength(2);
    expect(screen.getByTestId('home.search.hint.text', hidden)).toHaveTextContent("Try 'Cardiologist'");
  });
});

describe('Home: hints that fit the pill (item 7)', () => {
  const consultant = makeJob({
    id: 'c1',
    role: 'Consultant Cardiologist',
    specialty: 'Cardiology',
    category: 'Doctors',
    hospital: 'Heart Centre',
    hospitalId: 'h-heart',
    city: 'Kolkata',
    description: null,
    postedOn: null,
  });

  it('at 320 pt the long role is left out and a shorter hint leads; at 390 pt the role leads', async () => {
    atWindow(320);
    installJobsBackend({ jobs: [consultant] });
    await guestHome();
    await screen.findByTestId('job.card.c1');
    const shown = screen.getByTestId('home.search.hint.text', hidden);
    expect(shown).toHaveTextContent("Try 'Cardiology'");
    expect((shown.props.children as string).length).toBeLessThanOrEqual(hintMaxChars(320, 1));
  });

  it('at 390 pt the role itself fits and leads', async () => {
    atWindow(390);
    installJobsBackend({ jobs: [consultant] });
    await guestHome();
    await screen.findByTestId('job.card.c1');
    expect(screen.getByTestId('home.search.hint.text', hidden)).toHaveTextContent("Try 'Consultant Cardiologist'");
  });
});

describe('Home: pull to refresh (item 8b)', () => {
  it('asks for the insights again, so profile views update with the jobs', async () => {
    const backend = installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('home.insights');
    const insightsCalls = () => backend.calls.filter((c) => c.startsWith('GET /api/candidates/me/insights')).length;
    const before = insightsCalls();
    await act(async () => {
      screen.getByTestId('home.list').props.refreshControl.props.onRefresh();
    });
    await waitFor(() => expect(insightsCalls()).toBe(before + 1));
  });
});
