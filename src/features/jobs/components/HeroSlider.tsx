// Client #1 (UI-ROUND3.md): the website's Home hero (candidates/src/components/home/OpportunitiesHero.tsx). Three photos
// cross-fade every 5 s (1.5 s opacity fade; the incoming photo settles from 1.05 to 1 over 5 s) under the website's
// mobile overlay (white/60 -> white/40 -> white/85 top to bottom, plus white/50 -> transparent left to right). The
// content sits over it; the slide dots (active = wide brand pill) come last.
// The timer runs only while Home is on screen (`paused`) and the app is in front (AppState). Reduce Motion: no zoom,
// no auto-advance; the dots still switch, instantly.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import { colors, spacing } from '@/theme/tokens';

import { withAlpha } from './withAlpha';

export const HERO_INTERVAL_MS = 5000;
const FADE_MS = 1500;
const ZOOM_FROM = 1.05;

/** Website a1.png-a3.png, compressed to 1080 px wide (top kept, faces). */
export const HERO_SLIDES: readonly { source: number; alt: string }[] = [
  { source: require('../../../../assets/images/hero/hero-1.jpg'), alt: 'Indian medical professional' },
  { source: require('../../../../assets/images/hero/hero-2.jpg'), alt: 'Indian healthcare specialist' },
  { source: require('../../../../assets/images/hero/hero-3.jpg'), alt: 'Indian nurse smiling' },
];

// Website overlay colours (white at 60/40/85 % and 50 % -> 0), from the surface token.
const white = (alpha: number) => withAlpha(colors.surface, alpha);
// The last stop melts the photo into the page (the website shows a hard edge there).
const VERTICAL = [white(0.6), white(0.4), white(0.85), colors.background] as const;
const VERTICAL_AT = [0, 0.45, 0.82, 1] as const;
const HORIZONTAL = [white(0.5), white(0)] as const;

const DOT = 6;
const DOT_ACTIVE = 24;
/** The dots are drawn 6 pt tall; the slop brings each target to 26 pt tall. */
const DOT_SLOP = { top: 10, bottom: 10, left: 3, right: 3 };

type Props = {
  testID: string;
  children: ReactNode;
  /** True while the screen is not focused: the photos stop changing. */
  paused?: boolean;
};

export function HeroSlider({ testID, children, paused = false }: Props) {
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState(0);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);

  const running = !paused && foreground && !reduceMotion;
  useEffect(() => {
    if (!running) return undefined;
    // Restarted on every change, so a dot press gives the chosen photo its full 5 s.
    const timer = setTimeout(() => setActive((i) => (i + 1) % HERO_SLIDES.length), HERO_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [running, active]);

  return (
    <View testID={testID} style={styles.hero}>
      <View
        testID={`${testID}.slides`}
        style={styles.photos}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {HERO_SLIDES.map((slide, i) => (
          <Slide
            key={slide.alt}
            testID={`${testID}.slide.${i}`}
            source={slide.source}
            visible={i === active}
            reduceMotion={reduceMotion}
          />
        ))}
        <LinearGradient
          testID={`${testID}.overlay`}
          colors={VERTICAL}
          locations={VERTICAL_AT}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={HORIZONTAL}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </View>
      {children}
      <View testID={`${testID}.dots`} style={styles.dots}>
        {HERO_SLIDES.map((slide, i) => {
          const on = i === active;
          return (
            <PressableScale
              key={slide.alt}
              testID={`${testID}.dot.${i}`}
              accessibilityLabel={`Slide ${i + 1}`}
              accessibilityState={{ selected: on }}
              pressScale={1}
              hitSlop={DOT_SLOP}
              onPress={() => setActive(i)}
              style={styles.dotTarget}
            >
              <View
                testID={`${testID}.dot.${i}.mark`}
                style={[styles.dot, on ? styles.dotActive : styles.dotIdle]}
              />
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

function Slide({
  testID,
  source,
  visible,
  reduceMotion,
}: {
  testID: string;
  source: number;
  visible: boolean;
  reduceMotion: boolean;
}) {
  const opacity = useSharedValue(visible ? 1 : 0);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      opacity.set(visible ? 1 : 0);
      scale.set(1);
      return;
    }
    opacity.set(withTiming(visible ? 1 : 0, { duration: FADE_MS, easing: Easing.inOut(Easing.ease) }));
    if (visible) {
      // The website: scale-105 while hidden, scale-100 over 5 s once shown.
      scale.set(ZOOM_FROM);
      scale.set(withTiming(1, { duration: HERO_INTERVAL_MS, easing: Easing.out(Easing.ease) }));
    }
  }, [visible, reduceMotion, opacity, scale]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const zoom = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Animated.View testID={testID} style={[StyleSheet.absoluteFill, fade]}>
      <Animated.View style={[StyleSheet.absoluteFill, zoom]}>
        <Image
          source={source}
          contentFit="cover"
          contentPosition="top"
          accessible={false}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // No fixed height: the content sets it (320 pt, font scale 2). The photos fill whatever it is.
  hero: {
    overflow: 'hidden',
    backgroundColor: colors.background,
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['6'],
    paddingBottom: spacing['5'],
  },
  // Website (OpportunitiesHero.tsx: absolute inset-0 inside overflow-hidden): the photos sit behind the whole hero,
  // search card and dots included, at any font scale. Clipped here so the 1.05 zoom never pokes out under the wash.
  photos: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  // Website: mt-4, gap-1.5.
  dots: { flexDirection: 'row', alignItems: 'center', gap: spacing['1'] + spacing['0.5'], marginTop: spacing['4'] },
  dotTarget: { justifyContent: 'center' },
  dot: { height: DOT, borderRadius: DOT / 2 },
  dotActive: { width: DOT_ACTIVE, backgroundColor: colors.brand },
  dotIdle: { width: DOT, backgroundColor: withAlpha(colors.brand, 0.25) },
});
