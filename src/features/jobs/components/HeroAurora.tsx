// Client 2026-12-19 ("a better, dynamic animation behind the search"): the Home hero is a living navy aurora in the
// brand family instead of three cross-fading photos. Layers, back to front:
//  1. the navy base gradient (135deg);
//  2. three large soft radial blobs (brand blue, sky, indigo) drifting slowly, each on its own 14-22 s loop, and
//     nudged by the phone's tilt (useTiltParallax, up to 12 pt);
//  3. a faint diagonal light sweep every ~9 s ("radiant");
//  4. a 28-pt fade at the bottom that melts the hero into the page (no hard edge: client point, round 1);
//  5. the content (HomeScreen's pill, headline, ticker and white search card), moving 4 pt against the tilt.
// Everything that moves runs only while Home is on screen and the app is in front. Reduce Motion: still blobs, no
// sweep, no tilt.
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useState } from 'react';
import { AppState, type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { colors, hero, spacing } from '@/theme/tokens';

import { useTiltParallax } from './useTiltParallax';
import { withAlpha } from './withAlpha';

/** Blob layout as fractions of the hero: centre, radius (of the width), loop length and drift direction. */
const BLOBS = [
  { cx: 0.15, cy: 0.2, r: 0.7, ms: 16_000, dx: 0.1, dy: 0.06, opacity: 0.45, tilt: 12 },
  { cx: 0.9, cy: 0.35, r: 0.6, ms: 21_000, dx: -0.08, dy: 0.08, opacity: 0.35, tilt: 8 },
  { cx: 0.45, cy: 0.95, r: 0.65, ms: 14_000, dx: 0.06, dy: -0.07, opacity: 0.4, tilt: 10 },
] as const;
/** The sweep crosses in 2.4 s, then waits so a pass starts about every 9 s. */
const SWEEP_MS = 2400;
const SWEEP_GAP_MS = 6600;
const CONTENT_TILT = 4;
const FADE = 28;

type Props = {
  testID: string;
  children: ReactNode;
  /** True while Home is not on screen: nothing moves. */
  paused?: boolean;
};

export function HeroAurora({ testID, children, paused = false }: Props) {
  const reduceMotion = useReducedMotion();
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const [size, setSize] = useState({ width: 360, height: 360 });

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);

  const running = !paused && foreground && !reduceMotion;
  const tilt = useTiltParallax(running);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0 && (width !== size.width || height !== size.height)) setSize({ width, height });
  };

  const content = useAnimatedStyle(() => ({
    transform: [
      { translateX: -tilt.x.get() * CONTENT_TILT },
      { translateY: -tilt.y.get() * CONTENT_TILT },
    ],
  }));

  return (
    <View testID={testID} style={styles.hero} onLayout={onLayout}>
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
        {BLOBS.map((blob, i) => (
          <Blob
            key={hero.blobs[i]}
            testID={`${testID}.blob.${i}`}
            index={i}
            width={size.width}
            height={size.height}
            running={running}
            tiltX={tilt.x}
            tiltY={tilt.y}
          />
        ))}
        {reduceMotion ? null : <Sweep testID={`${testID}.sweep`} width={size.width} running={running} />}
        <LinearGradient
          testID={`${testID}.fade`}
          colors={[withAlpha(colors.background, 0), colors.background]}
          style={styles.fade}
        />
      </View>
      <Animated.View style={content}>{children}</Animated.View>
    </View>
  );
}

function Blob({
  testID,
  index,
  width,
  height,
  running,
  tiltX,
  tiltY,
}: {
  testID: string;
  index: number;
  width: number;
  height: number;
  running: boolean;
  tiltX: SharedValue<number>;
  tiltY: SharedValue<number>;
}) {
  const blob = BLOBS[index];
  const color = hero.blobs[index];
  const drift = useSharedValue(0);

  useEffect(() => {
    if (!running) {
      cancelAnimation(drift);
      return undefined;
    }
    drift.set(withRepeat(withTiming(1, { duration: blob.ms, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(drift);
  }, [running, drift, blob.ms]);

  const diameter = blob.r * 2 * width;
  const style = useAnimatedStyle(() => {
    const d = drift.get();
    return {
      transform: [
        { translateX: d * blob.dx * width + tiltX.get() * blob.tilt },
        { translateY: d * blob.dy * height + tiltY.get() * blob.tilt },
        { scale: 0.95 + d * 0.15 },
      ],
    };
  });

  const gradientId = `aurora-${index}`;
  return (
    <Animated.View
      testID={testID}
      style={[
        styles.blob,
        {
          width: diameter,
          height: diameter,
          left: blob.cx * width - diameter / 2,
          top: blob.cy * height - diameter / 2,
        },
        style,
      ]}
    >
      <Svg width={diameter} height={diameter}>
        <Defs>
          <RadialGradient id={gradientId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={blob.opacity} />
            <Stop offset="0.55" stopColor={color} stopOpacity={blob.opacity * 0.4} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={diameter / 2} cy={diameter / 2} r={diameter / 2} fill={`url(#${gradientId})`} />
      </Svg>
    </Animated.View>
  );
}

function Sweep({ testID, width, running }: { testID: string; width: number; running: boolean }) {
  const pass = useSharedValue(0);
  useEffect(() => {
    if (!running) {
      cancelAnimation(pass);
      pass.set(0);
      return undefined;
    }
    pass.set(
      withRepeat(
        withSequence(
          withTiming(0, { duration: 0 }),
          withDelay(SWEEP_GAP_MS, withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.quad) })),
        ),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(pass);
  }, [running, pass]);

  const band = width * 0.6;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: -band + pass.get() * (width + 2 * band) }, { rotate: '18deg' }],
  }));

  return (
    <Animated.View testID={testID} style={[styles.sweep, { width: band }, style]}>
      <LinearGradient
        colors={hero.sweep}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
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
  },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  blob: { position: 'absolute' },
  sweep: { position: 'absolute', top: '-40%', bottom: '-40%', left: 0 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE },
});
