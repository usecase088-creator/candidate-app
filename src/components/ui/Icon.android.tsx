// Android (and web): the Material Symbol is drawn as text here, not by expo-symbols' SymbolView.
//
// Why (client 2026-12-21, icons "appear one frame late"): SymbolView keeps a `loaded` state that starts false and is
// set after `Font.loadAsync(...)` resolves in an effect, so every newly mounted icon paints an empty box in its first
// frame and the glyph a frame or two later, even when the font is already in memory (the promise still resolves on a
// later tick). The bell in the top bar and the empty-state icon showed this after each tab switch. The font is loaded
// once with Inter (src/theme/fonts.ts, behind the splash), the codepoints are in src/theme/materialGlyphs.ts, and the
// glyph renders synchronously. A name the table does not know falls back to SymbolView.
//
// Size: the text grows with the phone's font size, so the glyph gets size / fontScale (Android scales it back to
// `size`) and the box stays `size`, so an icon is always the size the design asks for (seen on the phone, 2026-11-01).
import { type SymbolViewProps, SymbolView } from 'expo-symbols';
import { Text, useWindowDimensions, View } from 'react-native';

import { MATERIAL_SYMBOLS_FONT } from '@/theme/fonts';
import { materialGlyph } from '@/theme/materialGlyphs';
import { colors } from '@/theme/tokens';

export function Icon({ size = 24, style, name, tintColor, testID, ...props }: SymbolViewProps) {
  const { fontScale } = useWindowDimensions();
  const glyphSize = size / (fontScale || 1);
  const androidName = typeof name === 'object' ? name.android : undefined;
  const glyph = androidName ? materialGlyph(androidName) : null;
  if (!glyph) {
    return (
      <SymbolView
        {...props}
        testID={testID}
        name={name}
        tintColor={tintColor}
        size={glyphSize}
        style={[{ width: size, height: size }, style]}
      />
    );
  }
  return (
    <View {...props} testID={testID} style={[{ width: size, height: size }, style]}>
      <Text
        testID={testID ? `${testID}.glyph` : undefined}
        aria-hidden
        allowFontScaling
        style={{
          fontFamily: MATERIAL_SYMBOLS_FONT,
          color: tintColor ?? colors.foreground,
          fontSize: glyphSize,
          lineHeight: glyphSize,
        }}
      >
        {glyph}
      </Text>
    </View>
  );
}
