// Skeleton hand-off (client review 2026-12-18, "skeleton handoff"; transitions.dev "Skeleton loader and reveal"):
// when a list's data lands the shimmer does not hard-swap. Each of the first rows keeps its skeleton drawn over
// the real row and dissolves it (400 ms ease-in-out) while the row fades in from 0.98 scale, rows 40 ms apart.
// A load that ends under 200 ms, or Reduce Motion, swaps instantly (no flash of a fade nobody asked for).
import { type ReactNode, useEffect, useState } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

export const HANDOFF_MS = 400;
export const STAGGER_MS = 40;
export const STAGGER_ROWS = 6;
export const MIN_LOADING_MS = 200;
const EASE = Easing.inOut(Easing.quad);

/**
 * Tracks a list's `loading` flag. `revealing` is true for the hand-off window after a real load (longer than
 * 200 ms); `revealKey` changes once per hand-off so rows mounted during it know to animate.
 */
export function useSkeletonHandoff(loading: boolean): { revealing: boolean; revealKey: number } {
  const reduceMotion = useReducedMotion();
  // True once the current load has run for 200 ms (set by a timer, so a quick load never qualifies).
  const [longEnough, setLongEnough] = useState(false);
  const [prevLoading, setPrevLoading] = useState(loading);
  const [state, setState] = useState({ revealing: false, revealKey: 0 });

  useEffect(() => {
    if (!loading) return undefined;
    const t = setTimeout(() => setLongEnough(true), MIN_LOADING_MS);
    return () => clearTimeout(t);
  }, [loading]);

  // Decided during render (derived state), not in an effect: the rows mount in this very render and must know
  // they join the hand-off.
  if (prevLoading !== loading) {
    setPrevLoading(loading);
    if (loading) {
      setLongEnough(false);
    } else if (longEnough && !reduceMotion) {
      setState((s) => ({ revealing: true, revealKey: s.revealKey + 1 }));
    }
  }

  useEffect(() => {
    if (!state.revealing) return undefined;
    const t = setTimeout(
      () => setState((s) => ({ ...s, revealing: false })),
      HANDOFF_MS + STAGGER_MS * STAGGER_ROWS,
    );
    return () => clearTimeout(t);
  }, [state.revealing, state.revealKey]);

  return state;
}

export type SkeletonHandoffProps = {
  testID?: string;
  /** Row position: the delay is `index * 40 ms`; rows from the 7th on render plainly. */
  index: number;
  revealing: boolean;
  revealKey: number;
  /** The row's placeholder, drawn over the content while it dissolves. */
  skeleton: ReactNode;
  /** Where the skeleton sits over the row (the row's card margins, for instance). */
  overlayStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** Wraps one list row. Only rows that mount while `revealing` is true animate; everything else is a plain View. */
export function SkeletonHandoff({ testID, index, revealing, revealKey, skeleton, overlayStyle, children }: SkeletonHandoffProps) {
  // Decided once at mount: a row that appears mid-hand-off joins it; a row scrolled in later does not.
  const [joined] = useState(() => revealing && index < STAGGER_ROWS);
  const [key] = useState(revealKey);
  const active = joined && revealing && key === revealKey;
  if (!joined) return <View testID={testID}>{children}</View>;
  return (
    <HandoffRow testID={testID} index={index} active={active} skeleton={skeleton} overlayStyle={overlayStyle}>
      {children}
    </HandoffRow>
  );
}

function HandoffRow({
  testID,
  index,
  active,
  skeleton,
  overlayStyle,
  children,
}: Omit<SkeletonHandoffProps, 'revealing' | 'revealKey'> & { active: boolean }) {
  const reveal = useSharedValue(0);
  useEffect(() => {
    reveal.set(withDelay(index * STAGGER_MS, withTiming(1, { duration: HANDOFF_MS, easing: EASE })));
  }, [index, reveal]);

  const contentStyle = useAnimatedStyle(() => ({
    opacity: reveal.get(),
    transform: [{ scale: 0.98 + 0.02 * reveal.get() }],
  }));
  const skeletonStyle = useAnimatedStyle(() => ({ opacity: 1 - reveal.get() }));

  return (
    <View testID={testID}>
      <Animated.View testID={testID ? `${testID}.content` : undefined} style={contentStyle}>
        {children}
      </Animated.View>
      {active && (
        <Animated.View
          testID={testID ? `${testID}.skeleton` : undefined}
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[StyleSheet.absoluteFill, overlayStyle, skeletonStyle]}
        >
          {skeleton}
        </Animated.View>
      )}
    </View>
  );
}
