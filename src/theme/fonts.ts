// Inter, the website font (THEME.md). Per-weight imports so only these five faces are bundled.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import materialSymbols from 'expo-symbols/androidWeights/regular';

/** The Material Symbols face expo-symbols bundles for Android; loaded with Inter so icons draw in the first frame. */
export const MATERIAL_SYMBOLS_FONT = materialSymbols.name;

export const interAssets = {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
};

export const fontAssets = {
  ...interAssets,
  // Client 2026-12-21: icons popped in a frame late because expo-symbols loaded this font on each icon's first
  // render. Loaded once here, behind the splash, so Icon.android draws the glyph at once.
  [MATERIAL_SYMBOLS_FONT]: materialSymbols.font,
};
