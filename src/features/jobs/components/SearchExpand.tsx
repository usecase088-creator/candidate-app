// Client UI round (Dec 2026, "search expand"): the Search tab's search card unrolls out of a 44-pt round search
// button. The circle (showing the card's leading magnifier) appears first, then after 60 ms the clip springs to the
// card's full width and height and its corners ease from round to the card radius. The clip keeps following the
// card's measured size afterwards (chips, larger text). It draws the card's surface and shadow. Reduce Motion, or `play` false: full size at once.
import { type ReactNode, useEffect, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';

import { colors, radius, shadows } from '@/theme/tokens';

/** The round search button the card unrolls from. */
export const SEARCH_BUTTON = 44;
const START_DELAY_MS = 60;
const SPRING = { damping: 20, stiffness: 160, mass: 1 } as const;

type Props = { testID: string; play: boolean; children: ReactNode };

export function SearchExpand({ testID, play, children }: Props) {
  const reduceMotion = useReducedMotion();
  const animate = play && !reduceMotion;
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const p = useSharedValue(animate ? 0 : 1);
  const [measured, setMeasured] = useState(false);

  useEffect(() => {
    if (!measured) return;
    p.set(animate ? withDelay(START_DELAY_MS, withSpring(1, SPRING)) : 1);
  }, [measured, animate, p]);

  const onOuter = (e: LayoutChangeEvent) => width.set(e.nativeEvent.layout.width);
  const onContent = (e: LayoutChangeEvent) => {
    height.set(e.nativeEvent.layout.height);
    if (!measured) setMeasured(true);
  };

  const clip = useAnimatedStyle(() => {
    const w = width.get();
    const h = height.get();
    if (w === 0 || h === 0) return { opacity: animate ? 0 : 1 };
    const t = Math.min(1, Math.max(0, p.get()));
    const r0 = SEARCH_BUTTON / 2;
    return {
      opacity: 1,
      width: SEARCH_BUTTON + (w - SEARCH_BUTTON) * t,
      height: SEARCH_BUTTON + (h - SEARCH_BUTTON) * t,
      borderRadius: r0 + (radius.card - r0) * t,
    };
  });
  const inner = useAnimatedStyle(() => (width.get() > 0 ? { width: width.get() } : {}));

  return (
    <View testID={testID} onLayout={onOuter}>
      <Animated.View testID={`${testID}.clip`} style={[styles.clip, clip]}>
        <Animated.View testID={`${testID}.content`} onLayout={onContent} style={inner}>
          {children}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

// The clip draws the card's surface and shadow itself: its overflow would cut the inner card's shadow.
const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
    borderRadius: radius.card,
  },
});
