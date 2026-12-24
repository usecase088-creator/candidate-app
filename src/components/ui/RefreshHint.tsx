// Client review 2026-12-21: "reload animation is not added". Pull-to-refresh was there but nobody found it, so the
// first refreshable list a signed-in user sees plays a short peek: the list rides down 28 pt over the brand loader,
// holds, and springs back, with a "Pull down to refresh" caption that fades. Once per device (deviceFlags), on the
// UI thread; with Reduce Motion only the caption shows.
import { type ReactNode, useContext, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { getDeviceFlag, setDeviceFlag } from '@/lib/deviceFlags';
import { colors, spacing } from '@/theme/tokens';

import { Loader } from './Loader';
import { ContentTopInsetContext } from './Screen';
import { AppText } from './Text';
import { useScreenFocused } from './useScreenFocused';

export const REFRESH_HINT = {
  peek: 28,
  downMs: 300,
  holdMs: 600,
  captionMs: 2500,
  fadeMs: 400,
  spring: { damping: 14, stiffness: 180, mass: 1 },
} as const;

/** True once, the first time any list asks after the flag is confirmed unset; later callers get false. */
let claimed = false;

/**
 * Whether this mount should play the hint: reads the device flag once `enabled` turns true, claims the hint for this
 * device and sets the flag. Exposed for lists that render their own frame (ApplicationsScreen); most use <RefreshHint>.
 * Client-eye review 2026-12-25: with the four tabs mounted at start (lazy: false), only the focused list may claim it,
 * or the hint played on a tab nobody was looking at.
 */
export function useRefreshHint(enabled: boolean): boolean {
  const [play, setPlay] = useState(false);
  const focused = useScreenFocused();
  useEffect(() => {
    if (!enabled || !focused || claimed) return;
    let live = true;
    void getDeviceFlag('refreshHint').then((seen) => {
      if (!live || seen || claimed) return;
      claimed = true;
      setPlay(true);
      void setDeviceFlag('refreshHint');
    });
    return () => {
      live = false;
    };
  }, [enabled, focused]);
  return play;
}

/** Test seam: forget that the hint was claimed in this JS session. */
export function resetRefreshHintForTests() {
  claimed = false;
}

type Props = {
  testID: string;
  children: ReactNode;
  /** Play only once the list has data for a signed-in user (not over a skeleton or the signed-out state). */
  enabled?: boolean;
  /**
   * How far down the band and caption start: the status bar height on a screen that paints under it (Home, D37).
   * Defaults to what the enclosing Screen hands down (ContentTopInsetContext), 0 outside one.
   */
  topInset?: number;
};

/** Wraps a refreshable list (fills its parent). The peek band and caption sit behind and above the list. */
export function RefreshHint({ testID, children, enabled = true, topInset }: Props) {
  const reduceMotion = useReducedMotion();
  const play = useRefreshHint(enabled);
  const fromScreen = useContext(ContentTopInsetContext);
  const top = topInset ?? fromScreen ?? 0;
  const y = useSharedValue(0);
  const caption = useSharedValue(0);

  useEffect(() => {
    if (!play) return;
    caption.set(
      withSequence(
        withTiming(1, { duration: REFRESH_HINT.fadeMs }),
        withDelay(REFRESH_HINT.captionMs, withTiming(0, { duration: REFRESH_HINT.fadeMs })),
      ),
    );
    if (reduceMotion) return;
    y.set(
      withSequence(
        withTiming(REFRESH_HINT.peek, { duration: REFRESH_HINT.downMs, easing: Easing.out(Easing.cubic) }),
        withDelay(REFRESH_HINT.holdMs, withSpring(0, REFRESH_HINT.spring)),
      ),
    );
  }, [caption, play, reduceMotion, y]);

  const bodyStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const captionStyle = useAnimatedStyle(() => ({ opacity: caption.get() }));

  return (
    <View testID={testID} style={styles.fill}>
      {play && !reduceMotion && (
        <View testID={`${testID}.band`} pointerEvents="none" style={[styles.band, { top }]}>
          <Loader testID={`${testID}.loader`} />
        </View>
      )}
      <Animated.View testID={`${testID}.body`} style={[styles.fill, bodyStyle]}>
        {children}
      </Animated.View>
      {play && (
        <Animated.View
          testID={`${testID}.caption`}
          pointerEvents="none"
          style={[styles.caption, { top: top + spacing['2'] }, captionStyle]}
        >
          <AppText variant="caption" color="mutedForeground" align="center" maxFontSizeMultiplier={1.3}>
            Pull down to refresh
          </AppText>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: REFRESH_HINT.peek,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  caption: { position: 'absolute', left: spacing['4'], right: spacing['4'] },
});
