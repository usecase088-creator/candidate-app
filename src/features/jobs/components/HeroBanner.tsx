// Client 2026-12-21 ("change the hero animation, looks very bad"; reference: a calm, bold gradient banner with one big
// headline and a prompt box; "remove this header, hero should start from top, notification should be there"; "enlarge
// the hero"). The Home hero now starts under the status bar and carries the top row itself: menu, brand, and the
// bell (or Sign in). Under it: a small eyebrow, one big headline, a short line, the search pill, and up to three
// popular searches. The background is a still navy-to-brand gradient with two soft glows that breathe very slowly;
// nothing else moves (no aurora, ticker, tilt or ripple). Reduce Motion: fully still.
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { BrandMark } from '@/components/ui/BrandMark';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { useContentTopInset } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppText } from '@/components/ui/Text';
import { goToSignIn } from '@/features/auth/signInGate';
import { useDrawerStore } from '@/features/navigation/drawerStore';
import { NotificationBell } from '@/features/notifications/components/NotificationBell';
import { fontSizes, glass, headingLetterSpacing, hero, MIN_TOUCH, radius, spacing } from '@/theme/tokens';

import { withAlpha } from './withAlpha';

const MENU = { ios: 'line.3.horizontal', android: 'menu', web: 'menu' } as const;
const SEARCH = { ios: 'magnifyingglass', android: 'search', web: 'search' } as const;
/** The hero ends in a rounded edge (like the profile cover), not a fade into the page. */
const BOTTOM_RADIUS = 28;
const BRAND_HEIGHT = 24;
const GLOW = 340;
const GLOW_SMALL = 220;
/** One breath of the glows: 7 s in, 7 s out. Slow enough to feel still. */
const BREATH_MS = 7000;
/** The headline grows at most 1.3x: at 2.0 it ate the screen (same cap as the subtitle). */
const HEADLINE_MAX_SCALE = 1.3;
/** A popular-search chip, and the skeleton that holds its place while the jobs load. */
export const POPULAR_CHIP_HEIGHT = 32;
/** Three placeholder chips about as wide as "Staff Nurse", "Cardiologist", "Dental Surgeon". */
const SKELETON_CHIP_WIDTHS = [104, 112, 128] as const;

type Props = {
  testID: string;
  signedIn: boolean;
  /** The account's first name, for "Hi, Aarav". */
  firstName?: string;
  /** The search pill (HomeScreen owns it: the pinned bar reuses it). */
  search: ReactNode;
  /** The roles with the most open jobs; a tap searches that role. */
  popular: readonly string[];
  onPopular: (role: string) => void;
  /** True while Home is not on screen: the glows hold still. */
  paused?: boolean;
  /**
   * True while the jobs load (client-eye review 2026-12-25): chip skeletons hold the Popular row, so the hero does not
   * grow by a row when the roles arrive.
   */
  loading?: boolean;
};

export function HeroBanner({
  testID,
  signedIn,
  firstName,
  search,
  popular,
  onPopular,
  paused = false,
  loading = false,
}: Props) {
  // What the Screen hands down: the status bar height, or 0 when the offline banner already took it.
  const topInset = useContentTopInset();
  const reduceMotion = useReducedMotion();
  const openDrawer = useDrawerStore((s) => s.openDrawer);
  const breath = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion || paused) {
      breath.set(withTiming(1, { duration: 400 }));
      return;
    }
    breath.set(
      withRepeat(withTiming(0.72, { duration: BREATH_MS, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
  }, [breath, paused, reduceMotion]);

  const glowStyle = useAnimatedStyle(() => ({ opacity: breath.get() }));

  return (
    <View testID={testID} style={[styles.hero, { paddingTop: topInset + spacing['2'] }]}>
      <View
        testID={`${testID}.backdrop`}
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
        <Animated.View style={[styles.glow, glowStyle]}>
          <LinearGradient
            colors={[withAlpha(hero.blobs[1], 0.55), withAlpha(hero.blobs[1], 0)]}
            start={{ x: 0.2, y: 0.1 }}
            end={{ x: 0.8, y: 0.9 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View style={[styles.glowSmall, glowStyle]}>
          <LinearGradient
            colors={[withAlpha(hero.blobs[2], 0.45), withAlpha(hero.blobs[2], 0)]}
            start={{ x: 0.8, y: 0.9 }}
            end={{ x: 0.2, y: 0.1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>

      <View style={styles.topRow}>
        <PressableScale
          testID={`${testID}.menu`}
          accessibilityLabel="Menu"
          hitSlop={4}
          onPress={openDrawer}
          style={styles.iconButton}
        >
          <View style={styles.iconRing}>
            <Icon name={MENU} tintColor={hero.ink} size={20} />
          </View>
        </PressableScale>
        <View style={styles.brand}>
          <BrandMark testID={`${testID}.brand`} size={BRAND_HEIGHT} textStyle={styles.brandText} />
        </View>
        {signedIn ? (
          <NotificationBell testID={`${testID}.bell`} onDark />
        ) : (
          <PressableScale
            testID={`${testID}.signin`}
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            onPress={() => goToSignIn()}
            style={styles.signIn}
          >
            <AppText variant="label" weight="semibold" maxFontSizeMultiplier={1.3} style={styles.inkText}>
              Sign in
            </AppText>
          </PressableScale>
        )}
      </View>

      <AppText
        testID={`${testID}.eyebrow`}
        variant="label"
        maxFontSizeMultiplier={1.3}
        numberOfLines={1}
        style={styles.eyebrow}
      >
        {signedIn ? greeting(firstName) : 'Verified hospitals · Live openings'}
      </AppText>
      <AppText
        testID={`${testID}.headline`}
        accessibilityRole="header"
        weight="extrabold"
        maxFontSizeMultiplier={HEADLINE_MAX_SCALE}
        style={styles.headline}
      >
        {signedIn ? (
          "What's your next clinical role?"
        ) : (
          <>
            Your next clinical role, <Text style={styles.curated}>curated</Text> for you.
          </>
        )}
      </AppText>
      <AppText
        testID={`${testID}.subtitle`}
        variant="body"
        maxFontSizeMultiplier={1.3}
        style={styles.subtitle}
      >
        {/* A no-break space keeps the dash with "India" (review 2026-12-19: it dangled alone at a line end). */}
        {'Browse verified healthcare openings across India\u00A0— salary disclosed, credentials checked.'}
      </AppText>

      <View style={styles.search}>{search}</View>

      {popular.length === 0 && loading ? (
        <View
          testID={`${testID}.popular.skeleton`}
          style={[styles.popular, styles.popularRow]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <AppText variant="caption" maxFontSizeMultiplier={1.3} style={styles.popularLabel}>
            Popular
          </AppText>
          {SKELETON_CHIP_WIDTHS.map((width, i) => (
            <Skeleton
              key={width}
              testID={`${testID}.popular.skeleton.${i}`}
              width={width}
              height={POPULAR_CHIP_HEIGHT}
              radius={radius.full}
              onDark
            />
          ))}
        </View>
      ) : popular.length > 0 ? (
        <ScrollView
          testID={`${testID}.popular`}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.popular}
          contentContainerStyle={styles.popularRow}
        >
          <AppText variant="caption" maxFontSizeMultiplier={1.3} style={styles.popularLabel}>
            Popular
          </AppText>
          {popular.map((role, i) => (
            <PressableScale
              key={role}
              testID={`${testID}.popular.${i}`}
              accessibilityRole="button"
              accessibilityLabel={`Search ${role}`}
              onPress={() => onPopular(role)}
              style={styles.chip}
            >
              <Icon name={SEARCH} tintColor={hero.chipInkSoft} size={12} />
              <AppText variant="caption" numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.inkText}>
                {role}
              </AppText>
            </PressableScale>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

/** "Hi, Aarav": the first word of the account name (the website greets no one by title, so no "Dr."). */
function greeting(name: string | undefined): string {
  const first = (name ?? '').trim().split(/\s+/)[0];
  return first ? `Hi, ${first}` : 'Hi there';
}

const styles = StyleSheet.create({
  // No fixed height: the content sets it (320 pt, font scale 2); the gradient fills whatever it is.
  hero: {
    overflow: 'hidden',
    backgroundColor: hero.base.colors[0],
    paddingHorizontal: spacing['4'],
    paddingBottom: spacing['6'],
    borderBottomLeftRadius: BOTTOM_RADIUS,
    borderBottomRightRadius: BOTTOM_RADIUS,
  },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  glow: {
    position: 'absolute',
    top: -GLOW * 0.35,
    right: -GLOW * 0.3,
    width: GLOW,
    height: GLOW,
    borderRadius: GLOW / 2,
    overflow: 'hidden',
  },
  glowSmall: {
    position: 'absolute',
    bottom: -GLOW_SMALL * 0.4,
    left: -GLOW_SMALL * 0.25,
    width: GLOW_SMALL,
    height: GLOW_SMALL,
    borderRadius: GLOW_SMALL / 2,
    overflow: 'hidden',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'], minHeight: MIN_TOUCH },
  iconButton: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  iconRing: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: glass.darkBorder,
    backgroundColor: glass.darkFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { flex: 1 },
  brandText: { color: hero.ink },
  signIn: {
    minHeight: 36,
    paddingHorizontal: spacing['4'],
    justifyContent: 'center',
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: glass.darkBorder,
    backgroundColor: glass.darkFill,
  },
  inkText: { color: hero.ink },
  eyebrow: { marginTop: spacing['6'], color: hero.inkSoft },
  headline: {
    marginTop: spacing['1'],
    ...fontSizes['4xl'],
    letterSpacing: headingLetterSpacing(fontSizes['4xl'].fontSize),
    color: hero.ink,
  },
  curated: { color: hero.accent },
  subtitle: { marginTop: spacing['3'], color: hero.inkSoft },
  search: { marginTop: spacing['5'] },
  // One line that scrolls sideways, out to the hero's edges (three role names used to stack on three lines).
  popular: { marginTop: spacing['4'], marginHorizontal: -spacing['4'], flexGrow: 0 },
  popularRow: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'], paddingHorizontal: spacing['4'] },
  popularLabel: { color: hero.chipInkSoft, marginRight: spacing['1'] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['1'] + spacing['0.5'],
    minHeight: POPULAR_CHIP_HEIGHT,
    paddingHorizontal: spacing['3'],
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: hero.chipBorder,
    backgroundColor: hero.chipFill,
  },
});
