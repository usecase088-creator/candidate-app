import { type ReactNode, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { AppText } from '@/components/ui/Text';
import { arcOffset } from '@/features/jobs/components/MatchRing';
import { colors, radius, spacing } from '@/theme/tokens';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const FILL_MS = 900;
const STROKE = 4;

/**
 * Profile redesign (2026-12-19): the completeness ring drawn around the avatar on the gradient cover. The arc fills
 * from 0 to the value once (900 ms ease-out; Reduce Motion: drawn at once) on a faint white track; the percentage sits
 * in a small glass pill over the ring's bottom edge. The pill is the accessible element, so the avatar inside the
 * ring stays its own button: screen readers hear the website sentence, "Profile completeness: 94%".
 */
export function AvatarRing({
  testID,
  percent,
  size,
  children,
}: {
  testID: string;
  percent: number;
  /** Outer size of the ring; the child (the avatar) is centred inside it. */
  size: number;
  children?: ReactNode;
}) {
  const value = Math.min(100, Math.max(0, Math.round(percent)));
  const r = (size - STROKE) / 2;
  const circumference = 2 * Math.PI * r;
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(reduceMotion ? value : 0);

  useEffect(() => {
    shown.set(reduceMotion ? value : withTiming(value, { duration: FILL_MS, easing: Easing.out(Easing.cubic) }));
  }, [value, reduceMotion, shown]);

  const arcProps = useAnimatedProps(() => ({ strokeDashoffset: arcOffset(shown.get(), circumference) }));

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      {/* Start the arc at 12 o'clock with a View transform: the SVG rotation prop breaks on web. */}
      <View style={[StyleSheet.absoluteFill, styles.rotated]} pointerEvents="none">
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.primaryForegroundTint}
            strokeWidth={STROKE}
            fill="none"
          />
          <AnimatedCircle
            testID={`${testID}.arc`}
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.primaryForeground}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            animatedProps={arcProps}
            fill="none"
          />
        </Svg>
      </View>
      {children}
      <View
        testID={testID}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Profile completeness: ${value}%`}
        accessibilityValue={{ min: 0, max: 100, now: value }}
        style={styles.pill}
      >
        <AppText
          variant="caption"
          weight="semibold"
          color="brand"
          tabular
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
        >
          {`${value}%`}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  rotated: { transform: [{ rotate: '-90deg' }] },
  pill: {
    position: 'absolute',
    bottom: -spacing['2'],
    alignSelf: 'center',
    paddingHorizontal: spacing['2'],
    paddingVertical: 1,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    boxShadow: '0 1px 4px rgba(10,19,40,0.25)',
  },
});
