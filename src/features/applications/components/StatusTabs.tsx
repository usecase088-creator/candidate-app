import { LinearGradient } from 'expo-linear-gradient';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, radius, spacing } from '@/theme/tokens';

import { TABS, type Tab } from '../logic/status';

export const tabSlug = (tab: Tab) => tab.toLowerCase().replace(/\s+/g, '-');

type Props = { value: Tab; counts: Record<Tab, number>; onChange: (tab: Tab) => void };

/**
 * UI round 3: the website's status tabs (routes/applications.tsx): one row under a bottom border that scrolls
 * sideways; each tab is 14/500 text with a small count pill; the active tab is foreground text with a 2-pt brand
 * underline and a brand-soft count, the others muted with a transparent underline.
 */
export function StatusTabs({ value, counts, onChange }: Props) {
  return (
    <View>
      <ScrollView
        testID="applications.tabs"
        accessibilityRole="tablist"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.rail}
        contentContainerStyle={styles.content}
      >
        {TABS.map((t) => {
          const active = value === t;
          const id = `applications.tab.${tabSlug(t)}`;
          return (
            <PressableScale
              key={t}
              testID={id}
              accessibilityRole="tab"
              accessibilityLabel={`${t}, ${counts[t]}`}
              accessibilityState={{ selected: active }}
              haptic="selection"
              pressScale={1}
              onPress={() => onChange(t)}
              style={[styles.tab, { borderBottomColor: active ? colors.brand : 'transparent' }]}
            >
              <AppText
                testID={`${id}.label`}
                variant="body"
                weight="medium"
                color={active ? 'foreground' : 'mutedForeground'}
                numberOfLines={1}
              >
                {`${t} `}
              </AppText>
              <View
                testID={`${id}.count`}
                style={[styles.count, { backgroundColor: active ? colors.brandSoft : colors.muted }]}
              >
                <AppText
                  variant="caption"
                  weight="medium"
                  color={active ? 'brandText' : 'mutedForeground'}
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
  content: { gap: spacing['1'], paddingLeft: spacing['4'], paddingRight: spacing['8'] },
  fade: { position: 'absolute', top: 0, right: 0, bottom: 1, width: spacing['8'] },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['2'],
    borderBottomWidth: 2,
  },
  count: {
    borderRadius: radius.full,
    paddingHorizontal: spacing['1'] + spacing['0.5'],
    paddingVertical: spacing['0.5'],
    minWidth: 18,
    alignItems: 'center',
  },
});
