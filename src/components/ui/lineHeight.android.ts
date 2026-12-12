// Android (React Native 0.88, Fabric): the font size honours maxFontSizeMultiplier but the line height is scaled by
// the full font scale (TextAttributeProps.lineHeight uses toPixelFromSP without the cap), so capped text looked
// double-spaced at font scale 2 (round 3 review, x01). Pre-shrink it so Android draws base x min(scale, cap).
export function cappedLineHeight(lineHeight: number, cap: number, fontScale: number): number {
  // cap 0 (or less) means "no cap" in React Native.
  if (!(fontScale > 0) || !(cap > 0) || fontScale <= cap) return lineHeight;
  return (lineHeight * cap) / fontScale;
}
