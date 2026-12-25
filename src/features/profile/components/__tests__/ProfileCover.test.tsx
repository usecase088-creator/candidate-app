// Measured on the phone 2026-12-25: endless glows keep the phone drawing 60 frames a second on a still screen. The
// profile cover breathes once, then rests (the Home hero does the same).
import { act, renderWithProviders, screen } from '@/test/render';

import { ProfileCover } from '../ProfileCover';

type Glow = { props: { jestAnimatedStyle?: { value: { opacity?: number } } } };
const opacity = () =>
  (screen.getByTestId('cover.glow', { includeHiddenElements: true }) as unknown as Glow).props.jestAnimatedStyle?.value
    .opacity;
const pass = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('the glows breathe once and come to rest', async () => {
  await renderWithProviders(<ProfileCover testID="cover" />);
  await pass(4000);
  expect(opacity()).toBeGreaterThan(0.75);
  await pass(6000);
  for (let i = 0; i < 8; i++) {
    expect(opacity()).toBeCloseTo(0.55, 5);
    await pass(1700);
  }
});
