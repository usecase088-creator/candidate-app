import { colors, hero } from '@/theme/tokens';

/** The Home hero's colour at a height, 0 (top) to 1 (bottom): the same stops its gradient draws. */
export function heroColorAt(fraction: number): string {
  'worklet';
  const { colors: stops, locations } = hero.base;
  const at = Math.min(1, Math.max(0, fraction));
  let i = 0;
  while (i < stops.length - 2 && at > (locations[i + 1] ?? 1)) i++;
  const from = locations[i] ?? 0;
  const to = locations[i + 1] ?? 1;
  const mix = Math.min(1, Math.max(0, (at - from) / (to - from)));
  const channel = (hex: string, c: number) => parseInt(hex.slice(1 + 2 * c, 3 + 2 * c), 16);
  const a = stops[i] ?? '#000000';
  const b = stops[i + 1] ?? a;
  const [r, g, bl] = [0, 1, 2].map((c) => Math.round(channel(a, c) + (channel(b, c) - channel(a, c)) * mix));
  return `rgb(${r}, ${g}, ${bl})`;
}

/**
 * The strip behind the clock while Home scrolls: the colour the hero has right under it (it goes from blue to black,
 * so one fixed colour would show as a band), then the page colour once the hero is gone.
 */
export function clockStripColor(scrollY: number, topInset: number, heroHeight: number): string {
  'worklet';
  const at = (scrollY + topInset) / heroHeight;
  return at < 1 ? heroColorAt(at) : colors.background;
}
