import { act } from 'react';
import { Text, View } from 'react-native';

import { renderWithProviders, screen } from '@/test/render';

import {
  HANDOFF_MS,
  MIN_LOADING_MS,
  SkeletonHandoff,
  STAGGER_MS,
  STAGGER_ROWS,
  useSkeletonHandoff,
} from '../SkeletonHandoff';

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));

const hidden = { includeHiddenElements: true } as const;
const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

beforeEach(() => {
  jest.useFakeTimers();
  mockReduceMotion = false;
});
afterEach(() => {
  jest.useRealTimers();
});

/** A list of `count` rows that reports whether it is loading. */
function List({ loading, count = 8 }: { loading: boolean; count?: number }) {
  const { revealing, revealKey } = useSkeletonHandoff(loading);
  return (
    <View testID="list">
      <Text testID="state">{revealing ? 'revealing' : 'settled'}</Text>
      {!loading &&
        Array.from({ length: count }, (_, i) => (
          <SkeletonHandoff
            key={i}
            testID={`row.${i}`}
            index={i}
            revealing={revealing}
            revealKey={revealKey}
            skeleton={<View testID={`row.${i}.fake`} />}
          >
            <Text>{`Job ${i}`}</Text>
          </SkeletonHandoff>
        ))}
    </View>
  );
}

describe('useSkeletonHandoff + SkeletonHandoff', () => {
  it('constants: 400 ms cross-fade, 40 ms stagger for the first 6 rows, no hand-off under 200 ms', () => {
    expect(HANDOFF_MS).toBe(400);
    expect(STAGGER_MS).toBe(40);
    expect(STAGGER_ROWS).toBe(6);
    expect(MIN_LOADING_MS).toBe(200);
  });

  it('after a real load the skeleton stays over each row and dissolves into it, rows staggered', async () => {
    const r = await renderWithProviders(<List loading />);
    await advance(500);
    await r.rerender(<List loading={false} />);
    expect(screen.getByTestId('state')).toHaveTextContent('revealing');
    // Skeleton overlays over the first rows, none past the stagger window.
    expect(screen.getByTestId('row.0.skeleton', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId(`row.${STAGGER_ROWS - 1}.skeleton`, hidden)).toBeOnTheScreen();
    expect(screen.queryByTestId(`row.${STAGGER_ROWS}.skeleton`, hidden)).toBeNull();
    await advance(0);
    expect(screen.getByTestId('row.0.content')).toHaveAnimatedStyle({ opacity: 0, transform: [{ scale: 0.98 }] });
    expect(screen.getByTestId('row.0.skeleton', hidden)).toHaveAnimatedStyle({ opacity: 1 });
    await advance(HANDOFF_MS);
    expect(screen.getByTestId('row.0.content')).toHaveAnimatedStyle({ opacity: 1, transform: [{ scale: 1 }] });
    expect(screen.getByTestId('row.0.skeleton', hidden)).toHaveAnimatedStyle({ opacity: 0 });
    // Row 1 started 40 ms later, so it is still finishing.
    expect(screen.getByTestId('row.1.content')).not.toHaveAnimatedStyle({ opacity: 1 });
    await advance(STAGGER_MS * STAGGER_ROWS);
    expect(screen.getByTestId('state')).toHaveTextContent('settled');
    expect(screen.queryByTestId('row.0.skeleton', hidden)).toBeNull();
  });

  it('a load that finishes under 200 ms swaps straight to the content (no flash of a fade)', async () => {
    const r = await renderWithProviders(<List loading />);
    await advance(100);
    await r.rerender(<List loading={false} />);
    expect(screen.getByTestId('state')).toHaveTextContent('settled');
    expect(screen.queryByTestId('row.0.skeleton', hidden)).toBeNull();
    expect(screen.getByText('Job 0')).toBeOnTheScreen();
  });

  it('Reduce Motion: instant swap', async () => {
    mockReduceMotion = true;
    const r = await renderWithProviders(<List loading />);
    await advance(500);
    await r.rerender(<List loading={false} />);
    expect(screen.getByTestId('state')).toHaveTextContent('settled');
    expect(screen.queryByTestId('row.0.skeleton', hidden)).toBeNull();
  });

  it('rows that were never loading render plainly, with no overlay', async () => {
    await renderWithProviders(<List loading={false} />);
    expect(screen.getByTestId('state')).toHaveTextContent('settled');
    expect(screen.queryByTestId('row.0.skeleton', hidden)).toBeNull();
    expect(screen.getByText('Job 3')).toBeOnTheScreen();
  });
});
