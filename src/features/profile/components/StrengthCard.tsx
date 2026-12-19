import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import type { ChecklistItem } from '../logic/profileChecklist';

const ICONS = {
  done: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  todo: { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' },
  next: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
} as const;
/** Website ProfileStrengthCard (.ph-check): 12-pt items with 14-pt icons in 28-pt rows (client review 2026-12-12). */
const CHECK_ICON = 14;
const CHECK_ROW = 28;
/** A 28-pt row padded to the 44-pt touch target. */
const CHECK_SLOP = { top: 8, bottom: 8 };
const SEGMENT_MS = 320;
const SEGMENT_STAGGER = 60;

/**
 * Profile strength (client review D35, s50/s51). Complete (100%): one line, a check, "Profile complete" and 100%.
 * Otherwise "Profile strength", "x of y complete" and the percent, a segmented bar (one segment per checklist item;
 * done segments fill in turn), then only the open items (each opens the builder at its step) and "Complete profile".
 * The percent and the items come from one source (profileStrength), so they always agree.
 */
export function StrengthCard({
  percent,
  checklist,
  onOpenStep,
  onComplete,
}: {
  percent: number;
  checklist: ChecklistItem[];
  onOpenStep: (step: number) => void;
  onComplete: () => void;
}) {
  const done = checklist.filter((item) => item.done).length;
  const open = checklist.filter((item) => !item.done);
  if (open.length === 0) {
    return (
      <View
        testID="profile.strength"
        accessible
        accessibilityLabel={`Profile complete, ${percent}%`}
        style={[styles.card, styles.doneRow]}
      >
        <Animated.View entering={ZoomIn.springify().damping(14)}>
          <Icon
            testID="profile.strength.done.icon"
            name={ICONS.done}
            size={20}
            tintColor={colors.successText}
          />
        </Animated.View>
        <AppText testID="profile.strength.done" variant="rowTitle" style={styles.flex}>
          Profile complete
        </AppText>
        <AppText
          testID="profile.strength.percent"
          variant="label"
          weight="semibold"
          color="successText"
          tabular
        >
          {`${percent}%`}
        </AppText>
      </View>
    );
  }
  return (
    <View testID="profile.strength" style={styles.card}>
      <View style={styles.headRow}>
        <View style={styles.flex}>
          <AppText variant="rowTitle">Profile strength</AppText>
          <AppText testID="profile.strength.subtitle" variant="secondary" color="mutedForeground">
            {`${done} of ${checklist.length} complete`}
          </AppText>
        </View>
        <AppText testID="profile.strength.percent" variant="heading" color="brand" tabular>
          {`${percent}%`}
        </AppText>
      </View>
      <View testID="profile.strength.bar" style={styles.bar} accessible={false}>
        {checklist.map((item, i) => (
          <Segment key={item.key} testID={`profile.strength.bar.${i}`} done={item.done} index={i} />
        ))}
      </View>
      <View testID="profile.checklist" style={styles.checklist}>
        {open.map((item) => (
          <PressableScale
            key={item.key}
            testID={`profile.checklist.${item.key}`}
            accessibilityLabel={`${item.label}, not complete`}
            accessibilityRole="button"
            accessibilityHint="Opens the profile builder"
            pressScale={1}
            hitSlop={CHECK_SLOP}
            onPress={() => onOpenStep(item.step)}
            style={styles.check}
          >
            <Icon
              testID={`profile.checklist.${item.key}.icon`}
              name={ICONS.todo}
              size={CHECK_ICON}
              tintColor={colors.mutedForeground}
            />
            <AppText variant="secondary" style={styles.flex}>
              {item.label}
            </AppText>
            <Icon name={ICONS.next} size={12} tintColor={colors.mutedForeground} />
          </PressableScale>
        ))}
      </View>
      <Button
        testID="profile.strength.complete"
        label="Complete profile"
        variant="secondary"
        size="md"
        fullWidth
        onPress={onComplete}
      />
    </View>
  );
}

/** One bar segment; a done one fills left to right after `index` × 60 ms (Reduce Motion: filled at once). */
function Segment({ testID, done, index }: { testID: string; done: boolean; index: number }) {
  const reduceMotion = useReducedMotion();
  const fill = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (!done) return;
    fill.set(
      reduceMotion
        ? 1
        : withDelay(
            index * SEGMENT_STAGGER,
            withTiming(1, { duration: SEGMENT_MS, easing: Easing.out(Easing.cubic) }),
          ),
    );
  }, [done, index, reduceMotion, fill]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.get() }] }));
  return (
    <View testID={testID} style={styles.segment}>
      {done ? <Animated.View testID={`${testID}.fill`} style={[styles.segmentFill, style]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    marginTop: spacing['3'],
    marginHorizontal: spacing['4'],
    padding: spacing['4'],
    gap: spacing['3'],
    // D33: the website card (as the application cards): white, radius 16, faint edge, card shadow.
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    boxShadow: shadows.card,
  },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'], paddingVertical: spacing['3'] },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: spacing['3'] },
  bar: { flexDirection: 'row', gap: 2 },
  segment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.brandSoft,
    overflow: 'hidden',
  },
  segmentFill: { flex: 1, backgroundColor: colors.brand, transformOrigin: 'left' },
  checklist: { gap: spacing['0.5'] },
  check: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'], minHeight: CHECK_ROW },
});
