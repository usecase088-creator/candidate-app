// Client UI round (Dec 2026, "search expand"): the search card unrolls out of a 44-pt round search button (its
// magnifier shows first), to the full width and height, on a spring. Reduce Motion: shown at full size.
import { act } from 'react';
import { Text } from 'react-native';

import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { SEARCH_BUTTON, SearchExpand } from '../SearchExpand';

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));

const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

async function measure() {
  await fireEvent(screen.getByTestId('x'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 328, height: 160 } },
  });
  await fireEvent(screen.getByTestId('x.content'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 328, height: 150 } },
  });
}

beforeEach(() => {
  mockReduceMotion = false;
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe('SearchExpand', () => {
  it('starts as a 44-pt round button and unrolls to the full card', async () => {
    await renderWithProviders(
      <SearchExpand testID="x" play>
        <Text>card</Text>
      </SearchExpand>,
    );
    await measure();
    await advance(16);
    expect(screen.getByTestId('x.clip')).toHaveAnimatedStyle({
      width: SEARCH_BUTTON,
      height: SEARCH_BUTTON,
      borderRadius: SEARCH_BUTTON / 2,
    });
    await advance(2000);
    expect(screen.getByTestId('x.clip')).toHaveAnimatedStyle({ width: 328, height: 150 });
    expect(screen.getByText('card')).toBeOnTheScreen();
  });

  it('not playing (a search already typed): full size at once', async () => {
    await renderWithProviders(
      <SearchExpand testID="x" play={false}>
        <Text>card</Text>
      </SearchExpand>,
    );
    await measure();
    await advance(16);
    expect(screen.getByTestId('x.clip')).toHaveAnimatedStyle({ width: 328, height: 150 });
  });

  it('Reduce Motion: full size at once', async () => {
    mockReduceMotion = true;
    await renderWithProviders(
      <SearchExpand testID="x" play>
        <Text>card</Text>
      </SearchExpand>,
    );
    await measure();
    await advance(16);
    expect(screen.getByTestId('x.clip')).toHaveAnimatedStyle({ width: 328, height: 150 });
  });
});
