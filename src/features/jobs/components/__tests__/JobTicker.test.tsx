// Client 2026-12-19: a live ticker of real openings under the hero headline. Glass chips ("Role · Hospital") drift
// slowly sideways in a seamless loop, pause under the finger and open the job when tapped. While the jobs load it
// shows placeholder chips; with no jobs it is not drawn. Reduce Motion: a still row the user can scroll.
import { StyleSheet } from 'react-native';

import { fireEvent, renderWithProviders, screen } from '@/test/render';
import { hero } from '@/theme/tokens';

import { JobTicker, type TickerItem } from '../JobTicker';

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

const items: TickerItem[] = [
  { id: 'a', title: 'Cardiologist', hospital: 'Apollo', city: 'Chennai' },
  { id: 'b', title: 'Staff Nurse', hospital: 'Seed City Hospital', city: 'Kolkata' },
];

beforeEach(() => {
  mockReduceMotion = false;
});

const show = async (props: Partial<Parameters<typeof JobTicker>[0]> = {}) => {
  const onOpen = jest.fn();
  await renderWithProviders(
    <JobTicker testID="home.hero.ticker" items={items} loading={false} onOpen={onOpen} {...props} />,
  );
  return onOpen;
};

describe('JobTicker', () => {
  it('shows one glass chip per job with the role and the hospital', async () => {
    await show();
    const chip = await screen.findByTestId('home.hero.ticker.a');
    expect(chip).toHaveTextContent('Cardiologist · Apollo');
    expect(chip.props.accessibilityLabel).toBe('Cardiologist at Apollo, Chennai');
    expect(screen.getByTestId('home.hero.ticker.b')).toHaveTextContent('Staff Nurse · Seed City Hospital');
    expect(flat(chip.props.style)).toMatchObject({ backgroundColor: hero.chipFill, borderColor: hero.chipBorder });
  });

  it('tapping a chip opens that job', async () => {
    const onOpen = await show();
    await fireEvent.press(await screen.findByTestId('home.hero.ticker.b'));
    expect(onOpen).toHaveBeenCalledWith('b');
  });

  it('the loop copy is hidden from screen readers and has no duplicate test IDs', async () => {
    await show();
    await screen.findByTestId('home.hero.ticker.a');
    expect(screen.getAllByTestId('home.hero.ticker.a')).toHaveLength(1);
    const copy = screen.getByTestId('home.hero.ticker.loop', { includeHiddenElements: true });
    expect(copy.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('shows placeholder chips while the jobs load', async () => {
    await show({ items: [], loading: true });
    expect(await screen.findByTestId('home.hero.ticker.skeleton')).toBeOnTheScreen();
    expect(screen.queryByTestId('home.hero.ticker.a')).toBeNull();
  });

  it('is not drawn when there are no jobs', async () => {
    await show({ items: [], loading: false });
    expect(screen.queryByTestId('home.hero.ticker')).toBeNull();
  });

  it('Reduce Motion: a still row the user can scroll, no loop copy', async () => {
    mockReduceMotion = true;
    await show();
    expect(await screen.findByTestId('home.hero.ticker.static')).toBeOnTheScreen();
    expect(screen.getByTestId('home.hero.ticker.a')).toBeOnTheScreen();
    expect(screen.queryByTestId('home.hero.ticker.loop', { includeHiddenElements: true })).toBeNull();
  });
});
