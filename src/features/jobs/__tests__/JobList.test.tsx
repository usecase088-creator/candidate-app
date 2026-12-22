import { act } from 'react';
import { Text } from 'react-native';

import { colors } from '@/theme/tokens';
import { makeJob } from '@/test/msw/jobs';
import { renderWithProviders, screen } from '@/test/render';

import { JobList } from '../components/JobList';

jest.mock('expo-file-system', () => jest.requireActual('@/test/fakeFileSystem').fakeFileSystemModule);
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => false,
}));

const hidden = { includeHiddenElements: true } as const;
const jobs = Array.from({ length: 8 }, (_, i) => makeJob({ id: `j${i}`, role: `Role ${i}` }));
const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

function list(over: Partial<React.ComponentProps<typeof JobList>>) {
  return (
    <JobList
      testID="l"
      jobs={jobs}
      savedIds={new Set()}
      onToggleSave={() => {}}
      onOpen={() => {}}
      refreshing={false}
      onRefresh={() => {}}
      {...over}
    />
  );
}

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('JobList refresh', () => {
  it('uses a brand-tinted control; a background refetch shows the thin strip, not the disc', async () => {
    const r = await renderWithProviders(list({}));
    const control = () => screen.getByTestId('l').props.refreshControl;
    expect(control().props).toMatchObject({
      tintColor: colors.brand,
      colors: [colors.brand],
      progressBackgroundColor: colors.surface,
    });
    expect(screen.queryByTestId('l.refreshStrip', hidden)).toBeNull();
    await r.rerender(list({ refreshing: true }));
    expect(screen.getByTestId('l.refreshStrip', hidden)).toBeOnTheScreen();
    expect(control().props.refreshing).toBe(false);
  });

  it('after a pull the disc spins and the strip stays away', async () => {
    const onRefresh = jest.fn();
    const r = await renderWithProviders(list({ onRefresh }));
    await act(async () => {
      screen.getByTestId('l').props.refreshControl.props.onRefresh();
    });
    expect(onRefresh).toHaveBeenCalled();
    await r.rerender(list({ onRefresh, refreshing: true }));
    expect(screen.getByTestId('l').props.refreshControl.props.refreshing).toBe(true);
    expect(screen.queryByTestId('l.refreshStrip', hidden)).toBeNull();
  });
});

describe('JobList skeleton hand-off', () => {
  it('when a load ends the first rows carry a dissolving skeleton over them', async () => {
    const r = await renderWithProviders(list({ loading: true, jobs: [] }));
    await advance(500);
    await r.rerender(list({ loading: false }));
    expect(screen.getByTestId('l.row.0.skeleton', hidden)).toBeOnTheScreen();
    expect(screen.getByText('Role 0')).toBeOnTheScreen();
    await advance(700);
    expect(screen.queryByTestId('l.row.0.skeleton', hidden)).toBeNull();
  });

  it('a list that was never loading renders plain rows', async () => {
    await renderWithProviders(list({ header: <Text>Header</Text> }));
    expect(screen.getByText('Header')).toBeOnTheScreen();
    expect(screen.getByText('Role 0')).toBeOnTheScreen();
    expect(screen.queryByTestId('l.row.0.skeleton', hidden)).toBeNull();
  });
});

describe('JobList refresh hint (client review 2026-12-21)', () => {
  const { useSession, resetSessionForTests } = jest.requireActual<typeof import('@/features/auth/sessionStore')>(
    '@/features/auth/sessionStore',
  );
  const { resetRefreshHintForTests } = jest.requireActual<typeof import('@/components/ui/RefreshHint')>(
    '@/components/ui/RefreshHint',
  );
  beforeEach(() => {
    resetSessionForTests();
    resetRefreshHintForTests();
  });

  it('a signed-in user with jobs on screen gets the one-time "Pull down to refresh" peek', async () => {
    useSession.setState({ status: 'signedIn' });
    await renderWithProviders(list({}));
    await screen.findByTestId('l.hint.caption', hidden);
    expect(screen.getByTestId('l.hint.caption', hidden)).toHaveTextContent('Pull down to refresh');
  });

  it('nothing for a guest, while loading, or when the screen turns it off', async () => {
    const r = await renderWithProviders(list({}));
    await advance(1000);
    expect(screen.queryByTestId('l.hint.caption', hidden)).toBeNull();
    useSession.setState({ status: 'signedIn' });
    await r.rerender(list({ loading: true, jobs: [] }));
    await advance(1000);
    expect(screen.queryByTestId('l.hint.caption', hidden)).toBeNull();
    await r.rerender(list({ hint: false }));
    await advance(1000);
    expect(screen.queryByTestId('l.hint.caption', hidden)).toBeNull();
  });
});
