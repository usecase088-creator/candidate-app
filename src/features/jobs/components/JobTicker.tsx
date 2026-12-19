// Client 2026-12-19: a live ticker of real openings under the Home headline. Glass chips ("Role · Hospital") drift
// left at ~40 pt/s in a seamless loop (the row is drawn twice; the offset wraps at one row's width), pause under the
// finger and open the job when tapped. Loading: three placeholder chips. No jobs: nothing. Reduce Motion: one still
// row the user can scroll.
import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, ScrollView, StyleSheet, Text, View } from 'react-native';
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
    </View>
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
      <AppText variant="caption" numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.chipText}>
        <Text style={styles.chipTitle}>{item.title}</Text>
        {` · ${item.hospital}`}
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
    gap: spacing['1'] + spacing['0.5'],
    minHeight: CHIP_HEIGHT,
    maxWidth: 260,
    paddingHorizontal: spacing['3'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: hero.chipBorder,
    backgroundColor: hero.chipFill,
  },
  skeletonChip: { height: CHIP_HEIGHT },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: hero.chipDot },
  chipText: { color: hero.chipInkSoft, flexShrink: 1 },
  chipTitle: { color: hero.ink, fontFamily: fonts.semibold },
});
