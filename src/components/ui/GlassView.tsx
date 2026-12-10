// Android and web: see-through white without a live blur. expo-blur on Android needs a BlurTargetView around what
// sits behind, which does not work under scrolling lists; the stronger fill keeps text readable over photos.
import { View } from 'react-native';

import { glass } from '@/theme/tokens';

import { glassBase, type GlassViewProps } from './glassStyle';

export type { GlassViewProps };

export function GlassView({ testID, children, tone = 'light', style }: GlassViewProps) {
  const toneStyle =
    tone === 'dark'
      ? { backgroundColor: glass.darkFill, borderColor: glass.darkBorder }
      : { backgroundColor: glass.fillSolid };
  return (
    <View testID={testID} style={[glassBase, toneStyle, style]}>
      {children}
    </View>
  );
}
