/** A `#RRGGBB` token colour at `alpha` (0-1) as `#RRGGBBAA`: website tints such as `white/60` or `brand/25`. */
export function withAlpha(hex: string, alpha: number): string {
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
  return `${hex}${a.toString(16).padStart(2, '0').toUpperCase()}`;
}
