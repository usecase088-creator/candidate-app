import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { type LayoutChangeEvent, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useReducedMotion } from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { type PillBox, useSegmentPill } from '@/components/ui/useSegmentPill';
import { colors, radius, spacing } from '@/theme/tokens';

import { APPLIED_TABS, type Tab } from '../logic/status';

export const tabSlug = (tab: Tab) => tab.toLowerCase().replace(/\s+/g, '-');

type Props = {
  value: Tab;
  counts: Record<Tab, number>;
  onChange: (tab: Tab) => void;
  /** Client 2026-12-21: the list's swipe (useSegmentSwipe); the pill follows the finger. */
  drag?: SharedValue<number>;
};

type Box = PillBox;

/**
 * UI round 3: the website's status tabs (routes/applications.tsx): one row that scrolls sideways under a hairline;
 * each tab is 14/500 text with a small count pill. Client UI round (Dec 2026): the active tab sits on a soft brand pill
 * that glides between tabs (front edge first, back edge catching up); its label is brand text at once. Client
 * 2026-12-21: a swipe on the list below moves the pill with the finger (useSegmentPill with `drag`).
 */
export function StatusTabs({ value, counts, onChange, drag }: Props) {
  const reduceMotion = useReducedMotion();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [boxes, setBoxes] = useState<Partial<Record<Tab, Box>>>({});
  const active = boxes[value];
  const boxList = useMemo(() => APPLIED_TABS.map((t) => boxes[t]), [boxes]);
  const pillStyle = useSegmentPill({
    boxes: boxList,
    index: Math.max(0, APPLIED_TABS.indexOf(value)),
    reduceMotion,
    drag,
  });

  // The chosen tab scrolls into view, with a little of the previous one showing.
  useEffect(() => {
    if (active)
      scroller.current?.scrollTo({ x: Math.max(0, active.x - spacing['6']), animated: !reduceMotion });
  }, [active, reduceMotion]);

  const measure = (t: Tab) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    setBoxes((prev) =>
      prev[t]?.x === x && prev[t]?.width === width ? prev : { ...prev, [t]: { x, width } },
    );
  };

  return (
    <View>
      <ScrollView
        ref={scroller}
        testID="applications.tabs"
        accessibilityRole="tablist"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.rail}
        contentContainerStyle={styles.content}
      >
        <Animated.View
          testID="applications.tabs.pill"
          pointerEvents="none"
          style={[styles.pill, pillStyle]}
        />
        {APPLIED_TABS.map((t) => {
          const isActive = value === t;
          const id = `applications.tab.${tabSlug(t)}`;
          return (
            <PressableScale
              key={t}
              testID={id}
              accessibilityRole="tab"
              accessibilityLabel={`${t}, ${counts[t]}`}
              accessibilityState={{ selected: isActive }}
              haptic="selection"
              pressScale={0.96}
              onPress={() => onChange(t)}
              onLayout={measure(t)}
              style={styles.tab}
            >
              <AppText
                testID={`${id}.label`}
                variant="body"
                weight="medium"
                color={isActive ? 'brandText' : 'mutedForeground'}
                numberOfLines={1}
              >
                {`${t} `}
              </AppText>
              <View
                testID={`${id}.count`}
                style={[styles.count, { backgroundColor: isActive ? colors.surface : colors.muted }]}
              >
                <AppText
                  variant="caption"
                  weight="medium"
                  color={isActive ? 'brandText' : 'mutedForeground'}
                  tabular
                >
                  {String(counts[t])}
                </AppText>
              </View>
            </PressableScale>
          );
        })}
      </ScrollView>
      {/* Client review 2026-12-12: a tab cut at the edge looked broken; the fade says the row scrolls on. */}
      <LinearGradient
        testID="applications.tabs.fade"
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        colors={[FADE_FROM, colors.background]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.fade}
      />
    </View>
  );
}

/** The page background at 0 alpha (a plain 'transparent' fades through grey on iOS). */
const FADE_FROM = 'rgba(247,251,253,0)';

const styles = StyleSheet.create({
  rail: {
    flexGrow: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  content: {
    gap: spacing['1'],
    paddingLeft: spacing['4'],
    paddingRight: spacing['8'],
    paddingVertical: spacing['0.5'],
  },
  // 36 pt pill inside the 44 pt tab (2 + 4 = 6 from the rail's top and bottom).
  pill: {
    position: 'absolute',
    top: spacing['0.5'] + spacing['1'],
    bottom: spacing['0.5'] + spacing['1'],
    borderRadius: radius.full,
    backgroundColor: colors.brandSoft,
  },
  fade: { position: 'absolute', top: 0, right: 0, bottom: 0, width: spacing['8'] },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['2'],
    borderRadius: radius.full,
  },
  count: {
    borderRadius: radius.full,
    paddingHorizontal: spacing['1'] + spacing['0.5'],
    paddingVertical: spacing['0.5'],
    minWidth: 18,
    alignItems: 'center',
  },
});
