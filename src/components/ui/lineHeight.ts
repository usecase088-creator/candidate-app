// iOS and web cap the line height together with the font size: nothing to correct. Android: lineHeight.android.ts.
export function cappedLineHeight(lineHeight: number, _cap: number, _fontScale: number): number {
  return lineHeight;
}
