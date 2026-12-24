// Client 2026-12-21 ("Add a sidebar - all imp items should be there and it should be static for all the pages",
// Naukri app reference; Raj approved 2026-12-22). One drawer over the whole navigator, mounted once in the root
// layout: the hamburger in the TopBar / StackHeader / Home hero and an edge swipe from the left open it on every page.
//
// Our own sheet (Reanimated 4 + gesture-handler 3) rather than react-native-drawer-layout: that library is only a
// transitive dependency of expo-router here, its spring ignores Reduce Motion, and it hides the panel from
// accessibility (and so from every RNTL query) until its own animation reaches 95%, which never happens under the
// Reanimated Jest mock without fake timers. Here what is visible, pressable and accessible follows the `open` state;
// only the position and the scrim's opacity are animated. `front` style: the screen stays put, as in Naukri.
import { usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useSession } from '@/features/auth/sessionStore';
import { colors, motion } from '@/theme/tokens';

import { DrawerContent } from './DrawerContent';
import { useDrawerStore } from './drawerStore';

/** Panel width: 300 pt at most, 82% of the window on narrow phones (at 320 pt: 262). */
export const DRAWER_MAX_WIDTH = 300;
export const DRAWER_WIDTH_RATIO = 0.82;
export const drawerWidth = (windowWidth: number) =>
  Math.min(DRAWER_MAX_WIDTH, Math.round(windowWidth * DRAWER_WIDTH_RATIO));
/** Edge swipe that opens the drawer while it is closed. */
export const SWIPE_EDGE_WIDTH = 24;
/**
 * The edge swipe is on only at a tab root. On a pushed screen the left edge belongs to the platform back gesture (the
 * iOS back swipe, Android gesture navigation); the hamburger still opens the drawer there.
 */
export const TAB_ROOTS: ReadonlySet<string> = new Set(['/', '/search', '/applications', '/profile']);
export const isTabRoot = (pathname: string) => TAB_ROOTS.has(pathname);
/** The pan must move this far sideways before it is ours (a vertical move that far is a scroll, not ours). */
const PAN_SLOP = 5;
/** Released past this much of the width, or faster than this (pt/s), the drawer completes in that direction. */
const SETTLE_RATIO = 0.5;
const SETTLE_VELOCITY = 500;
/** No bounce at the end of the slide. */
const SPRING = { ...motion.spring, overshootClamping: true };

const clamp01 = (v: number) => {
  'worklet';
  return Math.min(1, Math.max(0, v));
};

export function AppDrawer({ children }: { children: ReactNode }) {
  const open = useDrawerStore((s) => s.open);
  const closeDrawer = useDrawerStore((s) => s.closeDrawer);
  const { width: windowWidth } = useWindowDimensions();
  const width = drawerWidth(windowWidth);
  const reduceMotion = useReducedMotion();
  const pathname = usePathname();
  const status = useSession((s) => s.status);
  // The content (and its queries) mounts on the first open, never before.
  const [everOpened, setEverOpened] = useState(open);
  if (open && !everOpened) setEverOpened(true);

  // 0 = closed, 1 = open; the finger drives it during a pan, the spring settles it.
  const progress = useSharedValue(open ? 1 : 0);
  const startProgress = useSharedValue(0);
  useEffect(() => {
    progress.set(reduceMotion ? (open ? 1 : 0) : withSpring(open ? 1 : 0, SPRING));
  }, [open, progress, reduceMotion]);
  // Nothing keeps animating after the drawer is gone.
  useEffect(() => () => cancelAnimation(progress), [progress]);

  // Closes on navigation: a row, a push tap, a deep link.
  useEffect(() => closeDrawer(), [pathname, closeDrawer]);
  // ...and on sign-out (button, expired token): the (tabs) layout replaces the screen with the login.
  useEffect(() => {
    if (status === 'signedOut') closeDrawer();
  }, [status, closeDrawer]);
  // Android hardware back closes the drawer first.
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeDrawer();
      return true;
    });
    return () => sub.remove();
  }, [open, closeDrawer]);

  // Closed on a pushed screen: no pan at all (the edge is the back gesture's). Open: the pan closes it anywhere.
  const panEnabled = open || isTabRoot(pathname);
  // Built once per open/route/width change (a new gesture every render would re-attach the detector every render).
  const pan = useMemo(() => {
    const settle = (nextOpen: boolean) => useDrawerStore.setState({ open: nextOpen });
    return (
      Gesture.Pan()
        .enabled(panEnabled)
        // Closed: only a 24-pt strip at the left edge, so sideways lists keep their swipes. Open: anywhere.
        .hitSlop(open ? { left: 0, right: 0 } : { left: 0, width: SWIPE_EDGE_WIDTH })
        .activeOffsetX([-PAN_SLOP, PAN_SLOP])
        .failOffsetY([-PAN_SLOP, PAN_SLOP])
        .onBegin(() => {
          startProgress.set(progress.get());
        })
        .onChange((e) => {
          progress.set(clamp01(startProgress.get() + e.translationX / width));
        })
        .onEnd((e) => {
          const fast = Math.abs(e.velocityX) > SETTLE_VELOCITY;
          const nextOpen = fast ? e.velocityX > 0 : progress.get() > SETTLE_RATIO;
          progress.set(withSpring(nextOpen ? 1 : 0, { ...SPRING, velocity: e.velocityX / width }));
          runOnJS(settle)(nextOpen);
        })
    );
  }, [open, panEnabled, progress, startProgress, width]);

  // Fully closed it is not drawn at all: its shadow would reach 24 px into every screen and cost a blur per frame.
  const panelStyle = useAnimatedStyle(() => ({
    opacity: progress.get() > 0 ? 1 : 0,
    transform: [{ translateX: -width * (1 - progress.get()) }],
  }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));

  return (
    // The gesture-handler root is the root layout's.
    <GestureDetector gesture={pan}>
      <Animated.View style={styles.root}>
        {/* The white sheet covers the clock: dark icons while open (Home's are light on its navy hero). */}
        {open ? <StatusBar style="dark" /> : null}
        <Animated.View
          style={styles.root}
          // While the drawer is open the screen behind it is out of reach for screen readers.
          importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
          accessibilityElementsHidden={open}
        >
          {children}
        </Animated.View>
        <Animated.View
          testID="drawer.scrim"
          pointerEvents={open ? 'auto' : 'none'}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          style={[StyleSheet.absoluteFill, styles.scrim, scrimStyle]}
        >
          <Pressable
            testID="drawer.close"
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            onPress={closeDrawer}
            style={styles.root}
          />
        </Animated.View>
        <Animated.View
          testID="drawer.sheet"
          pointerEvents={open ? 'auto' : 'none'}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          style={[styles.sheet, { width }, panelStyle]}
        >
          {everOpened ? <DrawerContent /> : null}
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrim: { backgroundColor: colors.overlay },
  sheet: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.surface,
    // Android edge-to-edge: the sheet paints under the status bar; DrawerContent pads the top inset.
    boxShadow: '0 0 24px rgba(10,18,31,0.18)',
  },
});
