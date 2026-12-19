import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { gradients } from '@/theme/tokens';

/** One breath: 6 s in, 6 s out (12 s loop). */
const BREATH_MS = 6000;
const GLOW = 260;

/**
 * Profile redesign (2026-12-19): the cover behind the profile hero. The app's navy-to-brand gradient (the CV header's,
 * 135°) with two soft radial glows that breathe slowly (scale and opacity, 12 s loop, out of phase). Reduce Motion:
 * still glows. Decorative only: hidden from screen readers.
 */
export function ProfileCover({ testID }: { testID: string }) {
  const reduceMotion = useReducedMotion();
  const breath = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    breath.set(withRepeat(withTiming(1, { duration: BREATH_MS, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [reduceMotion, breath]);
  const glowA = useAnimatedStyle(() => ({
    opacity: 0.55 + 0.3 * breath.get(),
    transform: [{ scale: 1 + 0.12 * breath.get() }],
  }));
  const glowB = useAnimatedStyle(() => ({
    opacity: 0.85 - 0.3 * breath.get(),
    transform: [{ scale: 1.1 - 0.1 * breath.get() }],
  }));

  return (
    <View
      testID={testID}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <LinearGradient
        colors={gradients.cv.colors}
        locations={gradients.cv.locations}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View style={[styles.glow, styles.glowTopRight, glowA]}>
        <Glow id="profileGlowA" color="#7FA8FF" />
      </Animated.View>
      <Animated.View style={[styles.glow, styles.glowBottomLeft, glowB]}>
        <Glow id="profileGlowB" color="#5B7CF0" />
      </Animated.View>
    </View>
  );
}

function Glow({ id, color }: { id: string; color: string }) {
  return (
    <Svg width={GLOW} height={GLOW}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.55} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={GLOW / 2} cy={GLOW / 2} r={GLOW / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', width: GLOW, height: GLOW },
  glowTopRight: { top: -GLOW / 2.4, right: -GLOW / 3 },
  glowBottomLeft: { bottom: -GLOW / 2, left: -GLOW / 3 },
});
