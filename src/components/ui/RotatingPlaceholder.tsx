import { useEffect, useState } from 'react';
import { AppState, StyleSheet, type StyleProp, type TextStyle, View, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { colors, fonts, fontSizes } from '@/theme/tokens';

/** Time each suggestion stays (client 2026-12-21: "maybe 2 sec delay in between"). */
export const ROTATE_MS = 2000;
/** The whole swap: the old text out (first half), the new text in (second half). */
export const SWAP_MS = 250;
const HALF = SWAP_MS / 2;
/** How far the text travels: up and out, in from below. */
const SHIFT = 8;
const EASE_OUT = Easing.in(Easing.quad);
const EASE_IN = Easing.out(Easing.quad);

export type RotatingPlaceholderProps = {
  /** The hints, in order; the list starts again after the last. */
  suggestions: readonly string[];
  /** Milliseconds each hint stays. */
  intervalMs?: number;
  /** Stop on the current hint (it stays visible). */
  paused?: boolean;
  /** Draw nothing (the field has text or focus) but keep the position in the list. */
  hidden?: boolean;
  testID: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
};

/** True while the app is on screen. */
export function useAppForeground(): boolean {
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);
  return foreground;
}

/**
 * Decorative rotating hint for an empty search field ("Try 'Cardiologist'" ... "Try 'ICU jobs in Mumbai'"): every
 * `intervalMs` the text slides up and fades while the next slides in from below (Reduce Motion: a plain change).
 * Stops while paused, hidden or in the background. Hidden from assistive tech: the real input keeps its static
 * placeholder and label. Positioned by the parent (usually over the input, `pointerEvents` none).
 */
export function RotatingPlaceholder({
  suggestions,
  intervalMs = ROTATE_MS,
  paused = false,
  hidden = false,
  testID,
  style,
  textStyle,
}: RotatingPlaceholderProps) {
  const reduceMotion = useReducedMotion();
  const foreground = useAppForeground();
  const [index, setIndex] = useState(0);
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);

  const running = !paused && !hidden && foreground && suggestions.length > 1;

  useEffect(() => {
    if (!running) return;
    let swap: ReturnType<typeof setTimeout> | undefined;
    const tick = setInterval(() => {
      if (reduceMotion) {
        setIndex((i) => i + 1);
        return;
      }
      translateY.set(withTiming(-SHIFT, { duration: HALF, easing: EASE_OUT }));
      opacity.set(withTiming(0, { duration: HALF, easing: EASE_OUT }));
      swap = setTimeout(() => {
        setIndex((i) => i + 1);
        translateY.set(SHIFT);
        translateY.set(withTiming(0, { duration: HALF, easing: EASE_IN }));
        opacity.set(withTiming(1, { duration: HALF, easing: EASE_IN }));
      }, HALF);
    }, intervalMs);
    return () => {
      clearInterval(tick);
      if (swap) clearTimeout(swap);
      cancelAnimation(translateY);
      cancelAnimation(opacity);
      translateY.set(0);
      opacity.set(1);
    };
  }, [running, intervalMs, reduceMotion, translateY, opacity]);

  const animated = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }],
  }));

  if (hidden || suggestions.length === 0) return null;
  const current = suggestions[index % suggestions.length];

  return (
    <View
      testID={testID}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.wrap, style]}
    >
      <Animated.Text
        testID={`${testID}.text`}
        numberOfLines={1}
        maxFontSizeMultiplier={1.5}
        style={[styles.text, textStyle, animated]}
      >
        {current}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { justifyContent: 'center', overflow: 'hidden' },
  // The same font as the search input, so the hint sits exactly where the typed text will.
  text: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.base.fontSize,
    lineHeight: fontSizes.base.lineHeight,
    color: colors.placeholder,
  },
});
