import { ScrollView, StyleSheet } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { spacing } from '@/theme/tokens';

type Props = {
  /** Distinct `job.category` values of the loaded jobs. */
  categories: string[];
  active: string | null;
  onChange: (category: string | null) => void;
  /** testID prefix (`{prefix}.rail`, `{prefix}.chip.{category}`); Home's pinned bar draws a second rail (D36 item 9). */
  testIDPrefix?: string;
};

/** Website CategoryRail wording: "All Roles" first. Built from real categories (PHASE-2.md finding 1). */
export function CategoryChips({ categories, active, onChange, testIDPrefix = 'categories' }: Props) {
  return (
    <ScrollView
      testID={`${testIDPrefix}.rail`}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled"
    >
      <Chip
        testID={`${testIDPrefix}.chip.all`}
        label="All Roles"
        selected={!active}
        onPress={() => onChange(null)}
      />
      {categories.map((c) => (
        <Chip
          key={c}
          testID={`${testIDPrefix}.chip.${c}`}
          label={c}
          selected={active === c}
          onPress={() => onChange(c)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing['2'],
    // Inside the scroller, so the chips scroll to the screen edge instead of being cut 16 pt before it.
    paddingHorizontal: spacing['4'],
    paddingVertical: spacing['2'] /* >= the chip hitSlop: Android clips touches outside the rail */,
  },
});
