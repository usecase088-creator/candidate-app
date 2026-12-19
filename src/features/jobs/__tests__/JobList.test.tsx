import { act } from 'react';
import { Text } from 'react-native';

import { colors } from '@/theme/tokens';
import { makeJob } from '@/test/msw/jobs';
import { renderWithProviders, screen } from '@/test/render';

import { JobList } from '../components/JobList';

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
