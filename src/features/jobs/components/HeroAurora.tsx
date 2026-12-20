// Client 2026-12-19 ("a better, dynamic animation behind the search"): the Home hero is a living navy aurora in the
// brand family instead of three cross-fading photos. Raj 2026-12-20 ("more crazy animations"): it is drawn on the GPU.
// Layers, back to front:
//  1. the navy base gradient (135deg), so there is never a blank frame before the GPU draws;
//  2. HeroCanvas (React Native Skia): a flowing noise aurora with medical crosses, following the phone's tilt
//     (useTiltParallax), glowing under the finger and rippling from a tap; a heartbeat (ECG) trace at a steady 75 bpm
//     runs along the top row behind the "Live" pill, and each beat sends a shockwave through the aurora;
//  3. a 28-pt rounded bottom edge (phone check 2026-12-19: the old fade left a haze under the search pill);
//  4. the content (HomeScreen's pill, headline, ticker and white search card), staggering in on first show and moving
//     4 pt against the tilt.
// Everything that moves runs only while Home is on screen and the app is in front. Reduce Motion: a still frame, no
// heartbeat, no tilt, no stagger.
import { LinearGradient } from 'expo-linear-gradient';
import { Children, type ComponentRef, type ReactNode, useEffect, useRef, useState } from 'react';
import { AppState, type GestureResponderEvent, type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { hero, spacing } from '@/theme/tokens';

import { HeroCanvas } from './HeroCanvas';
import { useTiltParallax } from './useTiltParallax';

const CONTENT_TILT = 4;
/** The hero ends in a rounded edge (like the profile cover), not a fade into the page. */
const BOTTOM_RADIUS = 28;
/** Content blocks come in 90 ms apart. */
const STAGGER_MS = 90;
const GLOW_IN_MS = 220;
const GLOW_OUT_MS = 700;
/** A tap's ripple lives 2.5 s (the shader stops drawing it there). */
const RIPPLE_S = 2.5;
/** A tap, not a scroll or a long press: the finger moved less than this and lifted within TAP_MS. */
const TAP_SLOP = 10;
const TAP_MS = 300;

type Props = {
  testID: string;
  children: ReactNode;
  /** True while Home is not on screen or the hero is scrolled away: nothing moves. */
  paused?: boolean;
  /** The signed-in greeting band: less padding, the same living aurora. */
  compact?: boolean;
};

export function HeroAurora({ testID, children, paused = false, compact = false }: Props) {
  const reduceMotion = useReducedMotion();
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const [size, setSize] = useState({ width: 360, height: 360 });
  const heroRef = useRef<ComponentRef<typeof View>>(null);
  const origin = useRef({ x: 0, y: 0 });
  const down = useRef<{ x: number; y: number; at: number; moved: boolean } | null>(null);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);

  const running = !paused && foreground && !reduceMotion;
  const tilt = useTiltParallax(running);
  const touchX = useSharedValue(-1000);
  const touchY = useSharedValue(-1000);
  const touchAmt = useSharedValue(0);
  const rippleX = useSharedValue(-1000);
  const rippleY = useSharedValue(-1000);
  const rippleAge = useSharedValue(RIPPLE_S);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0 && (width !== size.width || height !== size.height))
      setSize({ width, height });
  };

  // The hero only listens to touches (it never becomes the responder), so the buttons in it and the list scroll work
  // as before. The glow follows the finger in the hero's own coordinates.
  const place = (e: GestureResponderEvent) => {
    touchX.set(e.nativeEvent.pageX - origin.current.x);
    touchY.set(e.nativeEvent.pageY - origin.current.y);
  };
  const onTouchStart = (e: GestureResponderEvent) => {
    if (!running) return;
    const { pageX, pageY, timestamp } = e.nativeEvent;
    down.current = { x: pageX, y: pageY, at: timestamp, moved: false };
    heroRef.current?.measureInWindow((x: number, y: number) => {
      origin.current = { x, y };
      touchX.set(pageX - x);
      touchY.set(pageY - y);
    });
    place(e);
    touchAmt.set(withTiming(1, { duration: GLOW_IN_MS }));
  };
  const onTouchMove = (e: GestureResponderEvent) => {
    if (!running) return;
    place(e);
    const d = down.current;
    if (d && Math.hypot(e.nativeEvent.pageX - d.x, e.nativeEvent.pageY - d.y) > TAP_SLOP) d.moved = true;
  };
  const onTouchEnd = (e?: GestureResponderEvent) => {
    touchAmt.set(withTiming(0, { duration: GLOW_OUT_MS }));
    const d = down.current;
    down.current = null;
    if (!running || !d || !e) return;
    const { pageX, pageY, timestamp } = e.nativeEvent;
    const isTap = !d.moved && Math.hypot(pageX - d.x, pageY - d.y) <= TAP_SLOP && timestamp - d.at <= TAP_MS;
    if (!isTap) return;
    // Raj 2026-12-21 ("crazier"), reviewed: a tap (not a scroll) sends a ring out from the finger, with a soft tick.
    rippleX.set(pageX - origin.current.x);
    rippleY.set(pageY - origin.current.y);
    rippleAge.set(0);
    rippleAge.set(withTiming(RIPPLE_S, { duration: RIPPLE_S * 1000, easing: Easing.linear }));
    haptic('selection');
  };
  const onTouchCancel = () => {
    down.current = null;
    touchAmt.set(withTiming(0, { duration: GLOW_OUT_MS }));
  };

  const content = useAnimatedStyle(() => ({
    transform: [{ translateX: -tilt.x.get() * CONTENT_TILT }, { translateY: -tilt.y.get() * CONTENT_TILT }],
  }));

  return (
    <View
      ref={heroRef}
      testID={testID}
      style={[styles.hero, compact && styles.compact]}
      onLayout={onLayout}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchCancel}
    >
      <View
        testID={`${testID}.aurora`}
        style={styles.layer}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <LinearGradient
          testID={`${testID}.base`}
          colors={hero.base.colors}
          locations={hero.base.locations}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <HeroCanvas
          testID={`${testID}.canvas`}
          width={size.width}
          height={size.height}
          running={running}
          tiltX={tilt.x}
          tiltY={tilt.y}
          touchX={touchX}
          touchY={touchY}
          touchAmt={touchAmt}
          rippleX={rippleX}
          rippleY={rippleY}
          rippleAge={rippleAge}
        />
      </View>
      <Animated.View style={content}>
        {Children.toArray(children).map((child, i) => (
          <Animated.View
            // Children.toArray gives each child a stable key.
            key={(child as { key?: string }).key ?? i}
            testID={`${testID}.item.${i}`}
            entering={
              reduceMotion
                ? undefined
                : FadeInDown.delay(i * STAGGER_MS)
                    .springify()
                    .damping(18)
            }
          >
            {child}
          </Animated.View>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // No fixed height: the content sets it (320 pt, font scale 2); the aurora fills whatever it is.
  hero: {
    overflow: 'hidden',
    backgroundColor: hero.base.colors[0],
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['5'],
    paddingBottom: spacing['5'],
    borderBottomLeftRadius: BOTTOM_RADIUS,
    borderBottomRightRadius: BOTTOM_RADIUS,
  },
  compact: { paddingTop: spacing['4'], paddingBottom: spacing['4'] },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
});
