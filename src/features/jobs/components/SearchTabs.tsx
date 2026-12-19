import { StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import type { Listing } from '../filterStore';

const TABS: { id: Listing; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'gov', label: 'Govt' },
  { id: 'intl', label: 'International' },
];

/**
 * D36 item 5: All · Govt · International at the top of Search (a segmented control: the selected tab is the white
 * raised segment). testIDs `search.tab.{all|gov|intl}`.
 */
export function SearchTabs({ value, onChange }: { value: Listing; onChange: (tab: Listing) => void }) {
  return (
    <View testID="search.tabs" accessibilityRole="tablist" style={styles.track}>
      {TABS.map((t) => {
        const selected = t.id === value;
        return (
          <PressableScale
            key={t.id}
            testID={`search.tab.${t.id}`}
            accessibilityRole="tab"
            accessibilityLabel={
              t.id === 'intl' ? 'International jobs' : t.id === 'gov' ? 'Government jobs' : 'All jobs'
            }
            accessibilityState={{ selected }}
            pressScale={0.97}
            onPress={() => onChange(t.id)}
            style={[styles.tab, selected && styles.selected]}
          >
            <AppText
              variant="secondary"
              weight={selected ? 'semibold' : 'medium'}
              color={selected ? 'foreground' : 'mutedForeground'}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              maxFontSizeMultiplier={1.5}
            >
              {t.label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: spacing['1'],
    gap: spacing['1'],
    borderRadius: radius.md,
    backgroundColor: colors.muted,
  },
  tab: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing['2'],
    borderRadius: radius.sm,
  },
  selected: { backgroundColor: colors.surface, boxShadow: shadows.soft },
});
