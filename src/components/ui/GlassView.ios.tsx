// iOS: a real blur (expo-blur, website backdrop-blur) under a lighter white fill.
import { BlurView } from 'expo-blur';
import { StyleSheet, View } from 'react-native';

import { glass } from '@/theme/tokens';

import { glassBase, type GlassViewProps } from './glassStyle';

export function GlassView({ testID, children, tone = 'light', style }: GlassViewProps) {
  const dark = tone === 'dark';
  return (
    <View
      testID={testID}
      style={[glassBase, dark ? { borderColor: glass.darkBorder } : null, style]}
    >
      <BlurView
        intensity={dark ? 20 : 30}
        tint={dark ? 'dark' : 'light'}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: dark ? glass.darkFill : glass.fill }]}
        pointerEvents="none"
      />
      {children}
    </View>
  );
}
