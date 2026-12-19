import { useEffect } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { colors, radius } from '@/theme/tokens';

export type LoaderProps = {
  testID?: string;
  /** md: 6-pt dots (screens, lists). sm: 4-pt dots (inside buttons). */
  size?: 'sm' | 'md';
  /** Defaults to brand; buttons pass their text colour. */
  color?: string;
};

const DOT = { sm: 4, md: 6 } as const;
const GAP = { sm: 3, md: 5 } as const;
const RISE = -5;
const STEP_MS = 300;
const STAGGER_MS = 120;
const PULSE_MS = 600;
const EASE = Easing.inOut(Easing.quad);

/** Reduce Motion: a slow opacity pulse on the whole group (a crossfade, no travel). */
function usePulse(enabled: boolean) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!enabled) return;
    opacity.set(
      withRepeat(
        withSequence(withTiming(0.4, { duration: PULSE_MS, easing: EASE }), withTiming(1, { duration: PULSE_MS, easing: EASE })),
        -1,
      ),
    );
    return () => {
      cancelAnimation(opacity);
      opacity.set(1);
    };
  }, [enabled, opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.get() }));
}

function Dot({ index, size, color, still, testID }: { index: number; size: number; color: string; still: boolean; testID?: string }) {
  const y = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    y.set(
      withDelay(
        index * STAGGER_MS,
        withRepeat(
          withSequence(withTiming(RISE, { duration: STEP_MS, easing: EASE }), withTiming(0, { duration: STEP_MS, easing: EASE })),
          -1,
        ),
      ),
    );
    return () => {
      cancelAnimation(y);
      y.set(0);
    };
  }, [still, index, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return (
    <Animated.View
      testID={testID}
      style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]}
    />
  );
}

/**
 * The app's loader (client review 2026-12-18, point 6: "minimal and premium"): three brand dots rising and falling in
 * a staggered wave. Replaces the system spinner in buttons, error states and list refreshes. One "Loading" for
 * screen readers; with Reduce Motion the dots stay still and the group pulses instead.
 */
export function Loader({ testID, size = 'md', color = colors.brand }: LoaderProps) {
  const reduceMotion = useReducedMotion();
  const pulse = usePulse(reduceMotion);
  const dot = DOT[size];
  return (
    <Animated.View
      testID={testID}
      accessible
      accessibilityLabel="Loading"
      accessibilityRole="progressbar"
      style={[styles.row, { gap: GAP[size], height: dot - RISE }, pulse]}
    >
      {[0, 1, 2].map((i) => (
        <Dot key={i} index={i} size={dot} color={color} still={reduceMotion} testID={testID ? `${testID}.dot.${i}` : undefined} />
      ))}
    </Animated.View>
  );
}

const SWEEP_MS = 1000;
const SEGMENT = 0.4;

/** A 2-pt indeterminate bar: a brand segment sweeps across a brandSoft track every second (list refresh strip). */
export function LoaderBar({ testID }: { testID?: string }) {
  const reduceMotion = useReducedMotion();
  const pulse = usePulse(reduceMotion);
  const width = useSharedValue(0);
  const sweep = useSharedValue(0); // 0 = segment just off the left edge, 1 = off the right edge

  useEffect(() => {
    if (reduceMotion) return;
    sweep.set(0);
    sweep.set(withRepeat(withTiming(1, { duration: SWEEP_MS, easing: EASE }), -1));
    return () => {
      cancelAnimation(sweep);
      sweep.set(0);
    };
  }, [reduceMotion, sweep]);

  const segmentStyle = useAnimatedStyle(() => {
    const w = width.get();
    return { transform: [{ translateX: -SEGMENT * w + sweep.get() * (1 + SEGMENT) * w }] };
  });
  const onLayout = (e: LayoutChangeEvent) => width.set(e.nativeEvent.layout.width);

  return (
    <Animated.View
      testID={testID}
      accessible
      accessibilityLabel="Loading"
      accessibilityRole="progressbar"
      onLayout={onLayout}
      style={[styles.track, pulse]}
    >
      {!reduceMotion && (
        <Animated.View testID={testID ? `${testID}.segment` : undefined} style={[styles.segment, segmentStyle]} />
      )}
    </Animated.View>
  );
}

/** Centred loader for a block that is waiting (used by callers that had an ActivityIndicator). */
export function LoaderBlock({ testID, minHeight = 48 }: { testID?: string; minHeight?: number }) {
  return (
    <View style={[styles.block, { minHeight }]}>
      <Loader testID={testID} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', alignSelf: 'center' },
  track: { height: 2, width: '100%', backgroundColor: colors.brandSoft, overflow: 'hidden' },
  segment: { position: 'absolute', top: 0, bottom: 0, left: 0, width: `${SEGMENT * 100}%`, backgroundColor: colors.brand, borderRadius: radius.full },
  block: { alignItems: 'center', justifyContent: 'center' },
});
