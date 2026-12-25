// Client-eye review 2026-12-25: on a cold start the hero drew without its Popular row and grew ~48 pt when the jobs
// landed. While they load, three chip-shaped skeletons hold the row's height. And the hero clears exactly the top
// inset its Screen hands down (0 when the offline banner already took it).
import { StyleSheet, Text } from 'react-native';

import { ContentTopInsetContext } from '@/components/ui/Screen';
import { act, fireEvent, renderWithProviders, screen } from '@/test/render';
import { hero as heroColors, spacing } from '@/theme/tokens';

import { HeroBanner, POPULAR_CHIP_HEIGHT } from '../HeroBanner';

const mockInsets = { top: 0, bottom: 0, left: 0, right: 0 };
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => mockInsets,
}));

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
const hero = (over: Partial<React.ComponentProps<typeof HeroBanner>> = {}) => (
  <HeroBanner
    testID="home.hero"
    signedIn={false}
    search={<Text>search</Text>}
    popular={[]}
    onPopular={jest.fn()}
    {...over}
  />
);

afterEach(() => {
  mockInsets.top = 0;
});

describe('HeroBanner: the Popular row while the jobs load', () => {
  it('loading: three chip skeletons of the chip height hold the row (no jump when the roles arrive)', async () => {
    await renderWithProviders(hero({ loading: true }));
    const row = screen.getByTestId('home.hero.popular.skeleton', { includeHiddenElements: true });
    expect(row).toBeOnTheScreen();
    const chips = screen.getAllByTestId(/^home\.hero\.popular\.skeleton\.\d$/, { includeHiddenElements: true });
    expect(chips).toHaveLength(3);
    for (const chip of chips) {
      expect(flat(chip.props.style).height).toBe(POPULAR_CHIP_HEIGHT);
      // See-through like the real chips: the page skeleton's near-white glared on the navy hero.
      expect(flat(chip.props.style).backgroundColor).toBe(heroColors.chipFill);
    }
    // The same slot as the real row.
    expect(flat(row.props.style).marginTop).toBe(spacing['4']);
    expect(screen.queryByTestId('home.hero.popular')).toBeNull();
  });

  it('loaded: the real chips in the same slot, with the chip height', async () => {
    const onPopular = jest.fn();
    await renderWithProviders(hero({ popular: ['Staff Nurse', 'Cardiologist'], onPopular }));
    expect(screen.queryByTestId('home.hero.popular.skeleton', { includeHiddenElements: true })).toBeNull();
    const row = screen.getByTestId('home.hero.popular');
    expect(flat(row.props.style).marginTop).toBe(spacing['4']);
    const chip = screen.getByTestId('home.hero.popular.0');
    expect(flat(chip.props.style).minHeight).toBe(POPULAR_CHIP_HEIGHT);
    await fireEvent.press(chip);
    expect(onPopular).toHaveBeenCalledWith('Staff Nurse');
  });

  // On a 360-pt phone three role names stacked on three lines and pushed the jobs off the first screen.
  it('the chips stay on one line that scrolls sideways, edge to edge', async () => {
    await renderWithProviders(hero({ popular: ['Staff Nurse', 'Consultant Cardiologist', 'Locum Dental Surgeon'] }));
    const row = screen.getByTestId('home.hero.popular');
    expect(row.props.horizontal).toBe(true);
    expect(row.props.showsHorizontalScrollIndicator).toBe(false);
    expect(flat(row.props.contentContainerStyle).flexWrap).toBeUndefined();
    expect(flat(row.props.style).marginHorizontal).toBe(-spacing['4']);
    expect(flat(row.props.contentContainerStyle).paddingHorizontal).toBe(spacing['4']);
  });

  it('loaded with no roles at all: no row and no skeleton', async () => {
    await renderWithProviders(hero({ loading: false }));
    expect(screen.queryByTestId('home.hero.popular')).toBeNull();
    expect(screen.queryByTestId('home.hero.popular.skeleton', { includeHiddenElements: true })).toBeNull();
  });
});

describe('HeroBanner: the top inset', () => {
  it('clears the inset its Screen hands down', async () => {
    mockInsets.top = 47;
    await renderWithProviders(<ContentTopInsetContext.Provider value={47}>{hero()}</ContentTopInsetContext.Provider>);
    expect(flat(screen.getByTestId('home.hero').props.style).paddingTop).toBe(47 + spacing['2']);
  });

  it('when the offline banner already took the inset, the hero starts right under it', async () => {
    mockInsets.top = 47;
    await renderWithProviders(<ContentTopInsetContext.Provider value={0}>{hero()}</ContentTopInsetContext.Provider>);
    expect(flat(screen.getByTestId('home.hero').props.style).paddingTop).toBe(spacing['2']);
  });
});

// Measured on the phone 2026-12-25: the glows breathed for ever, so Home redrew 60 times a second with nobody touching it.
describe('HeroBanner: the glows breathe once, then rest', () => {
  type Glow = { props: { jestAnimatedStyle?: { value: { opacity?: number } } } };
  // Both glows share one animated style; Reanimated's Jest build reports its live value on the last view that uses it.
  const opacity = () =>
    (screen.getByTestId('home.hero.glow', { includeHiddenElements: true }) as unknown as Glow).props.jestAnimatedStyle?.value
      .opacity;
  const pass = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('dims and comes back within ten seconds, and does not move again', async () => {
    await renderWithProviders(hero());
    await pass(4000);
    expect(opacity()).toBeLessThan(0.8);
    await pass(6000);
    for (let i = 0; i < 8; i++) {
      expect(opacity()).toBeCloseTo(1, 5);
      await pass(1700);
    }
  });

  it('coming back to Home does not start it again', async () => {
    const view = await renderWithProviders(hero());
    await pass(4000);
    expect(opacity()).toBeLessThan(0.8);
    await pass(6000);
    await view.rerender(hero({ paused: true }));
    await pass(1000);
    await view.rerender(hero({ paused: false }));
    await pass(4000);
    expect(opacity()).toBeCloseTo(1, 5);
  });
});
