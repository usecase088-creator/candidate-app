import { useMemo, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useReducedMotion } from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { type PillBox, useSegmentPill } from '@/components/ui/useSegmentPill';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

export const MY_JOBS_VIEWS = ['saved', 'applied', 'interviews'] as const;
export type MyJobsView = (typeof MY_JOBS_VIEWS)[number];

const LABELS: Record<MyJobsView, string> = { saved: 'Saved', applied: 'Applied', interviews: 'Interviews' };

export const isMyJobsView = (v: unknown): v is MyJobsView =>
  typeof v === 'string' && (MY_JOBS_VIEWS as readonly string[]).includes(v);

/**
 * D36 item 2: Saved · Applied · Interviews at the top of My jobs, a three-part segmented control (the selected part is
 * a white tile on the grey track, like the sign-in tabs). Segments grow with the text, so large fonts wrap, not cut.
 * Client 2026-12-21: the tile glides to the chosen part, and follows the finger when the list below is swiped
 * (useSegmentSwipe's `drag`).
 */
export function MyJobsSegments({
  value,
  onChange,
  badges = {},
  drag,
}: {
  value: MyJobsView;
  onChange: (v: MyJobsView) => void;
  /** A small count on a part (Interviews: invitations waiting for an answer). Zero or missing: none. */
  badges?: Partial<Record<MyJobsView, number>>;
  /** The list's swipe (useSegmentSwipe); the tile follows the finger. */
  drag?: SharedValue<number>;
}) {
  const reduceMotion = useReducedMotion();
  const [boxes, setBoxes] = useState<Partial<Record<MyJobsView, PillBox>>>({});
  const boxList = useMemo(() => MY_JOBS_VIEWS.map((v) => boxes[v]), [boxes]);
  const tileStyle = useSegmentPill({
    boxes: boxList,
    index: MY_JOBS_VIEWS.indexOf(value),
    reduceMotion,
    drag,
  });
  const measure = (v: MyJobsView) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    setBoxes((prev) =>
      prev[v]?.x === x && prev[v]?.width === width ? prev : { ...prev, [v]: { x, width } },
    );
  };
  return (
    <View testID="myjobs.segments" accessibilityRole="tablist" style={styles.track}>
      <Animated.View testID="myjobs.segments.tile" pointerEvents="none" style={[styles.tile, tileStyle]} />
      {MY_JOBS_VIEWS.map((v) => {
        const selected = v === value;
        const badge = badges[v] ?? 0;
        return (
          <PressableScale
            key={v}
            testID={`myjobs.segment.${v}`}
            accessibilityRole="tab"
            accessibilityLabel={badge > 0 ? `${LABELS[v]}, ${badge} waiting for your answer` : LABELS[v]}
            accessibilityState={{ selected }}
            haptic="selection"
            onPress={() => onChange(v)}
            onLayout={measure(v)}
            style={styles.segment}
          >
            <AppText
              variant="rowTitle"
              color={selected ? 'foreground' : 'mutedForeground'}
              align="center"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              maxFontSizeMultiplier={1.5}
            >
              {LABELS[v]}
            </AppText>
            {badge > 0 ? (
              <View testID={`myjobs.segment.${v}.badge`} style={styles.badge}>
                <AppText
                  variant="caption"
                  weight="semibold"
                  tabular
                  maxFontSizeMultiplier={1.3}
                  style={styles.badgeText}
                >
                  {badge > 9 ? '9+' : String(badge)}
                </AppText>
              </View>
            ) : null}
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    marginHorizontal: spacing['4'],
    marginTop: spacing['3'],
    padding: spacing['1'],
    gap: spacing['1'],
    borderRadius: radius.full,
    backgroundColor: colors.fill,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing['1'],
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing['1'],
    borderRadius: radius.full,
  },
  // The white tile under the selected part: 4 pt inside the track, like the parts themselves.
  tile: {
    position: 'absolute',
    top: spacing['1'],
    bottom: spacing['1'],
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    boxShadow: shadows.soft,
  },
  badge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: spacing['1'],
    borderRadius: radius.full,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.primaryForeground },
});
