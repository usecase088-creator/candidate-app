// Client 2026-12-19: a live ticker of real openings under the Home headline. Glass chips ("Role · Hospital") drift
// left at ~40 pt/s in a seamless loop (the row is drawn twice; the offset wraps at one row's width), pause under the
// finger and open the job when tapped. Loading: three placeholder chips. No jobs: nothing. Reduce Motion: one still
// row the user can scroll.
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentType, type ReactElement, type ReactNode, useEffect, useState } from 'react';
import { type LayoutChangeEvent, ScrollView, StyleSheet, View, type ViewProps } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { fonts, hero, radius, spacing } from '@/theme/tokens';

export type TickerItem = { id: string; title: string; hospital: string; city?: string | null };

/** Drift speed in points per second. */
export const TICKER_SPEED = 40;
const CHIP_HEIGHT = 32;
const GAP = spacing['2'];
const DOT = 6;
const SKELETON_WIDTHS = [148, 120, 164] as const;

type Props = {
  testID: string;
  items: readonly TickerItem[];
  loading: boolean;
  onOpen: (id: string) => void;
  /** True while Home is not on screen: the row stops. */
  paused?: boolean;
};

export function JobTicker({ testID, items, loading, onOpen, paused = false }: Props) {
  const reduceMotion = useReducedMotion();

  if (items.length === 0) {
    if (!loading) return null;
    return (
      <View testID={testID} style={styles.wrap}>
        <View testID={`${testID}.skeleton`} style={styles.row} accessible={false}>
          {SKELETON_WIDTHS.map((w) => (
            <View key={w} style={[styles.chip, styles.skeletonChip, { width: w }]} />
          ))}
        </View>
      </View>
    );
  }

  if (reduceMotion) {
    return (
      <ScrollView
        testID={`${testID}.static`}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.wrap}
        contentContainerStyle={styles.track}
        accessibilityLabel="Latest openings"
      >
        <View testID={testID} style={styles.row}>
          <Chips testID={testID} items={items} onOpen={onOpen} />
        </View>
      </ScrollView>
    );
  }

  return <Marquee testID={testID} items={items} onOpen={onOpen} paused={paused} />;
}

function Marquee({
  testID,
  items,
  onOpen,
  paused,
}: {
  testID: string;
  items: readonly TickerItem[];
  onOpen: (id: string) => void;
  paused: boolean;
}) {
  // One row's width including the gap before the copy: the offset wraps there, so the loop has no seam.
  const [rowWidth, setRowWidth] = useState(0);
  const [touching, setTouching] = useState(false);
  const offset = useSharedValue(0);

  const moving = rowWidth > 0 && !paused && !touching;
  useEffect(() => {
    if (!moving) {
      cancelAnimation(offset);
      return undefined;
    }
    // Resume from where it stopped: repeat from the current offset to one row further, linearly.
    const from = offset.get() % rowWidth;
    offset.set(from);
    offset.set(
      withRepeat(
        withTiming(from + rowWidth, { duration: (rowWidth / TICKER_SPEED) * 1000, easing: Easing.linear }),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(offset);
  }, [moving, rowWidth, offset]);

  const slide = useAnimatedStyle(() => ({
    transform: [{ translateX: rowWidth > 0 ? -(offset.get() % rowWidth) : 0 }],
  }));

  const onRowLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width) + GAP;
    if (w !== rowWidth) setRowWidth(w);
  };

  return (
    <View
      testID={testID}
      style={styles.wrap}
      accessibilityLabel="Latest openings"
      onTouchStart={() => setTouching(true)}
      onTouchEnd={() => setTouching(false)}
      onTouchCancel={() => setTouching(false)}
    >
      <EdgeFade testID={testID}>
        <Animated.View style={[styles.track, slide]}>
          <View style={styles.row} onLayout={onRowLayout}>
            <Chips testID={testID} items={items} onOpen={onOpen} />
          </View>
          <View
            testID={`${testID}.loop`}
            style={styles.row}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Chips items={items} onOpen={onOpen} />
          </View>
        </Animated.View>
      </EdgeFade>
    </View>
  );
}

/** The library types its class against older React types; this is the same component, typed for JSX. */
const Masked = MaskedView as unknown as ComponentType<ViewProps & { maskElement: ReactElement }>;

/** Chips melt into the hero at both edges instead of being cut off by a hard line. */
function EdgeFade({ testID, children }: { testID: string; children: ReactNode }) {
  return (
    <Masked
      maskElement={
        <LinearGradient
          testID={`${testID}.fade`}
          colors={hero.tickerMask.colors}
          locations={hero.tickerMask.locations}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      }
    >
      {children}
    </Masked>
  );
}

function Chips({
  testID,
  items,
  onOpen,
}: {
  /** Only the first copy carries test IDs (the loop copy would duplicate them). */
  testID?: string;
  items: readonly TickerItem[];
  onOpen: (id: string) => void;
}) {
  return items.map((item) => (
    <PressableScale
      key={item.id}
      testID={testID ? `${testID}.${item.id}` : `ticker.copy.${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${item.title} at ${item.hospital}${item.city ? `, ${item.city}` : ''}`}
      pressScale={0.96}
      haptic="selection"
      onPress={() => onOpen(item.id)}
      style={styles.chip}
    >
      <View style={styles.dot} />
      {/* Sibling texts, not a nested span: Android measures a nested semibold span with the regular font, so the
          chip came out narrower than its title and the next chip covered it (found on the phone, 2026-12-19). */}
      <AppText variant="caption" maxFontSizeMultiplier={1.3} style={styles.chipTitle}>
        {item.title}
      </AppText>
      <AppText variant="caption" maxFontSizeMultiplier={1.3} style={styles.chipText}>
        {`· ${item.hospital}`}
      </AppText>
    </PressableScale>
  ));
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: -spacing['4'], overflow: 'hidden' },
  track: { flexDirection: 'row', gap: GAP, paddingHorizontal: spacing['4'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: GAP },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['1'],
    minHeight: CHIP_HEIGHT,
    paddingHorizontal: spacing['3'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: hero.chipBorder,
    backgroundColor: hero.chipFill,
  },
  skeletonChip: { height: CHIP_HEIGHT },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: hero.chipDot },
  chipText: { color: hero.chipInkSoft },
  chipTitle: { color: hero.ink, fontFamily: fonts.semibold },
});
