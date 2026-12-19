// Client UI round (Dec 2026, "liquid heart", replaces the bookmark): the saved-job heart fills like a glass from the
// bottom (600 ms), its surface sloshes (a sine wave whose height swings and dies out on a loose spring), then it pops
// (1 -> 1.2 -> 1) with six small particles. Un-saving drains it (300 ms). Only the user's own save celebrates
// (`celebrate`); a heart that arrives saved (list load, recycled cell) is simply full. Reduce Motion: no slosh, pop or
// particles, the fill changes at once. Drawn with react-native-svg (ClipPath), no native mask.
import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Path } from 'react-native-svg';

import { colors, motion } from '@/theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Material "favorite" in a 24 box (x 2..22, y 3..21.35). */
const HEART =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';
/** The liquid surface's y when empty (just under the heart's tip) and when full (just over its top). */
export const HEART_BOTTOM = 22;
export const HEART_TOP = 2;

const FILL_MS = 600;
const DRAIN_MS = 300;
const POP_DELAY_MS = 330;
const POP_UP_MS = 110;
const POP_SCALE = 1.2;
const BURST_MS = 250;
const WAVE_AMPLITUDE = 1.6;
const PARTICLES = 6;

/** The surface's y for a fill of 0..1. */
export function heartLevel(fill: number): number {
  'worklet';
  return HEART_BOTTOM + (HEART_TOP - HEART_BOTTOM) * fill;
}

/** The liquid: a sine surface at `level` (amplitude `amp`, shifted by `phase`), closed down to the bottom of the box. */
export function wavePath(level: number, amp: number, phase: number): string {
  'worklet';
  let d = `M0 ${level}`;
  for (let x = 2; x <= 24; x += 2) {
    const y = level + amp * Math.sin((x / 24) * 2 * Math.PI + phase);
    d += ` L${x} ${Math.round(y * 100) / 100}`;
  }
  return `${d} L24 24 L0 24 Z`;
}

/** The outline: muted when not saved, the heart red when saved. */
export const heartOutline = (saved: boolean) => (saved ? colors.heart : colors.mutedForeground);

type Props = {
  testID: string;
  saved: boolean;
  size: number;
  /** True when this saved state comes from the user's own tap: fill, slosh, pop and burst. */
  celebrate?: boolean;
};

export function LiquidHeart({ testID, saved, size, celebrate = false }: Props) {
  const reduceMotion = useReducedMotion();
  const clipId = `heart${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const fill = useSharedValue(saved ? 1 : 0);
  const slosh = useSharedValue(0);
  const phase = useSharedValue(0);
  const scale = useSharedValue(1);
  const burst = useSharedValue(0);
  const party = saved && celebrate && !reduceMotion;

  useEffect(() => {
    if (!saved) {
      fill.set(reduceMotion ? 0 : withTiming(0, { duration: DRAIN_MS, easing: Easing.in(Easing.quad) }));
      return;
    }
    if (!party) {
      fill.set(1);
      return;
    }
    fill.set(0);
    fill.set(withTiming(1, { duration: FILL_MS, easing: Easing.out(Easing.cubic) }));
    slosh.set(1);
    slosh.set(withSpring(0, { damping: 6, stiffness: 120, mass: 1 }));
    phase.set(0);
    phase.set(withTiming(Math.PI * 4, { duration: 1200, easing: Easing.linear }));
    scale.set(
      withDelay(
        POP_DELAY_MS,
        withSequence(
          withTiming(POP_SCALE, { duration: POP_UP_MS, easing: Easing.out(Easing.quad) }),
          withSpring(1, motion.spring),
        ),
      ),
    );
    burst.set(0);
    burst.set(
      withDelay(POP_DELAY_MS, withTiming(1, { duration: BURST_MS, easing: Easing.out(Easing.quad) })),
    );
  }, [saved, party, reduceMotion, fill, slosh, phase, scale, burst]);

  const liquidProps = useAnimatedProps(() => ({
    d: wavePath(heartLevel(fill.get()), WAVE_AMPLITUDE * slosh.get(), phase.get()),
  }));
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Animated.View testID={testID} style={[{ width: size, height: size }, popStyle]}>
      <View
        testID={`${testID}.art`}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      >
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Defs>
            <ClipPath id={clipId}>
              <Path d={HEART} />
            </ClipPath>
          </Defs>
          <AnimatedPath
            testID={`${testID}.liquid`}
            clipPath={`url(#${clipId})`}
            fill={colors.heart}
            animatedProps={liquidProps}
          />
          <Path
            testID={`${testID}.outline`}
            d={HEART}
            fill="none"
            stroke={heartOutline(saved)}
            strokeWidth={1.75}
            strokeLinejoin="round"
          />
        </Svg>
        {party ? <Burst testID={`${testID}.burst`} progress={burst} size={size} /> : null}
      </View>
    </Animated.View>
  );
}

function Burst({ testID, progress, size }: { testID: string; progress: SharedValue<number>; size: number }) {
  return (
    <View testID={testID} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: PARTICLES }, (_, i) => (
        <Particle key={i} index={i} progress={progress} size={size} />
      ))}
    </View>
  );
}

const DOT = 4;

function Particle({ index, progress, size }: { index: number; progress: SharedValue<number>; size: number }) {
  const angle = (index / PARTICLES) * 2 * Math.PI - Math.PI / 2;
  const reach = size * 0.75;
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p > 0 && p < 1 ? 1 - p : 0,
      transform: [
        { translateX: Math.cos(angle) * reach * p },
        { translateY: Math.sin(angle) * reach * p },
        { scale: 1 - 0.5 * p },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.dot,
        { left: size / 2 - DOT / 2, top: size / 2 - DOT / 2 },
        index % 2 === 1 && styles.dotAlt,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: colors.heart,
  },
  dotAlt: { backgroundColor: colors.warning },
});
