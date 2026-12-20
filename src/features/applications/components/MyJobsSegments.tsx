import { StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

export const MY_JOBS_VIEWS = ['saved', 'applied', 'interviews'] as const;
export type MyJobsView = (typeof MY_JOBS_VIEWS)[number];

const LABELS: Record<MyJobsView, string> = { saved: 'Saved', applied: 'Applied', interviews: 'Interviews' };

export const isMyJobsView = (v: unknown): v is MyJobsView =>
  typeof v === 'string' && (MY_JOBS_VIEWS as readonly string[]).includes(v);

/**
 * D36 item 2: Saved · Applied · Interviews at the top of My jobs, a three-part segmented control (the selected part is
 * a white tile on the grey track, like the sign-in tabs). Segments grow with the text, so large fonts wrap, not cut.
 */
export function MyJobsSegments({
  value,
  onChange,
  badges = {},
}: {
  value: MyJobsView;
  onChange: (v: MyJobsView) => void;
  /** A small count on a part (Interviews: invitations waiting for an answer). Zero or missing: none. */
  badges?: Partial<Record<MyJobsView, number>>;
}) {
  return (
    <View testID="myjobs.segments" accessibilityRole="tablist" style={styles.track}>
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
            style={[styles.segment, selected && styles.selected]}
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
  selected: { backgroundColor: colors.surface, boxShadow: shadows.soft },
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
