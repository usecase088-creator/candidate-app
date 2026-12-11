// Client #1 (UI-ROUND3.md): the website hero (OpportunitiesHero.tsx): three photos cross-fading every 5 s under a
// white gradient, with slide dots (active = wide brand pill). The timer stops while Home is not on screen or the app is
// in the background, and Reduce Motion turns the auto-advance off (dots still switch, instantly).
import { act } from '@testing-library/react-native';
import { AppState, type AppStateStatus, StyleSheet, Text } from 'react-native';

import { fireEvent, renderWithProviders, screen } from '@/test/render';
import { colors } from '@/theme/tokens';

import { HERO_INTERVAL_MS, HERO_SLIDES, HeroSlider } from '../HeroSlider';

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
const selected = (i: number) => screen.getByTestId(`home.hero.dot.${i}`).props.accessibilityState?.selected;
const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

// Advancing 15 s of fake time runs every Reanimated frame of the fades and zooms: slow on the 8 GB laptop.
jest.setTimeout(30_000);

let appStateHandler: (s: AppStateStatus) => void = () => undefined;
beforeEach(() => {
  jest.useFakeTimers();
  mockReduceMotion = false;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, h) => {
    appStateHandler = h as (s: AppStateStatus) => void;
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const show = (paused = false) =>
  renderWithProviders(
    <HeroSlider testID="home.hero" paused={paused}>
      <Text>content</Text>
    </HeroSlider>,
  );

describe('HeroSlider', () => {
  it('draws the three website photos, the content over them and three dots; the first is active', async () => {
    await show();
    expect(HERO_SLIDES).toHaveLength(3);
    for (const i of [0, 1, 2]) expect(screen.getByTestId(`home.hero.slide.${i}`, { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText('content')).toBeOnTheScreen();
    expect(selected(0)).toBe(true);
    expect(selected(1)).toBe(false);
  });

  it('the active dot is a wide brand pill, the others small tinted dots', async () => {
    await show();
    const active = flat(screen.getByTestId('home.hero.dot.0.mark').props.style);
    const idle = flat(screen.getByTestId('home.hero.dot.1.mark').props.style);
    expect(active).toMatchObject({ width: 24, height: 6, backgroundColor: colors.brand });
    expect(idle).toMatchObject({ width: 6, height: 6 });
    expect(idle.backgroundColor).not.toBe(colors.brand);
  });

  it('moves to the next photo every 5 s and wraps around', async () => {
    await show();
    expect(HERO_INTERVAL_MS).toBe(5000);
    await advance(5000);
    expect(selected(1)).toBe(true);
    await advance(5000);
    expect(selected(2)).toBe(true);
    await advance(5000);
    expect(selected(0)).toBe(true);
  });

  it('a dot jumps to its photo', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Slide 3' }));
    expect(selected(2)).toBe(true);
  });

  it('paused (Home not on screen): no advance', async () => {
    await show(true);
    await advance(15000);
    expect(selected(0)).toBe(true);
  });

  it('app in the background: no advance; back in front: it goes on', async () => {
    await show();
    await act(async () => appStateHandler('background'));
    await advance(15000);
    expect(selected(0)).toBe(true);
    await act(async () => appStateHandler('active'));
    await advance(5000);
    expect(selected(1)).toBe(true);
  });

  it('Reduce Motion: no auto-advance, the dots still switch', async () => {
    mockReduceMotion = true;
    await show();
    await advance(15000);
    expect(selected(0)).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Slide 2' }));
    expect(selected(1)).toBe(true);
  });

  it('the photos are decorative (hidden from screen readers)', async () => {
    await show();
    expect(screen.getByTestId('home.hero.slides', { includeHiddenElements: true })).toHaveProp('importantForAccessibility', 'no-hide-descendants');
  });

  // Phone review: the 1.05 zoom poked a strip of un-washed photo out under the wash, and the photo stopped halfway
  // down the hero (website: the photo sits behind the whole hero, inset-0, clipped).
  it('the photos fill the whole hero and are clipped, so the zoom never shows past the wash', async () => {
    await show();
    const style = flat(screen.getByTestId('home.hero.slides', { includeHiddenElements: true }).props.style);
    expect(style).toMatchObject({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' });
    expect(style.height).toBeUndefined();
  });
});
