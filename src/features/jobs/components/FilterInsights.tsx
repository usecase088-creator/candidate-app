import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/ui/Text';
import { glass, radius, spacing } from '@/theme/tokens';

import type { JobInsights } from '../logic/filter';

const TILES = [
  { key: 'roles', label: 'Roles' },
  { key: 'topLpa', label: 'Top LPA' },
  { key: 'bestFit', label: 'Best fit' },
] as const satisfies readonly { key: keyof JobInsights; label: string }[];

/**
 * The website filter panel's three insight tiles (FilterSidebar `Insight`): Roles, Top LPA, Best fit, in one row, as
 * dark glass on the panel's gradient header (white/10 fill, white/15 ring, small uppercase label). Review 2026-12-19:
 * one slim strip (label and value on one line) so the header no longer takes a fifth of the sheet.
 * At large text each tile stacks label over value.
 * Each tile is one accessibility element ("Top LPA, 40"). testIDs: `{testID}` for the row and
 * `{tilePrefix}.roles|topLpa|bestFit` for the tiles.
 */
export function FilterInsights({
  insights,
  testID,
  tilePrefix,
}: {
  insights: JobInsights;
  testID: string;
  tilePrefix: string;
}) {
  // Large text: label over value, so neither is cut to "TO…" / "…95%" (phone, 2026-12-20).
  const large = useWindowDimensions().fontScale > 1.3;
  return (
    <View testID={testID} style={styles.row}>
      {TILES.map(({ key, label }) => (
        <View
          key={key}
          testID={`${tilePrefix}.${key}`}
          accessible
          accessibilityLabel={`${label}, ${insights[key]}`}
          style={[styles.tile, large && styles.tileStacked]}
        >
          <AppText
            variant="caption"
            weight="semibold"
            color="primaryForegroundMuted"
            numberOfLines={1}
            maxFontSizeMultiplier={1.5}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[styles.label, styles.shrink]}
          >
            {label}
          </AppText>
          <AppText variant="secondary" weight="semibold" color="primaryForeground" tabular numberOfLines={1}>
            {insights[key]}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing['2'] },
  // flex 1 + minWidth 0: three equal tiles that shrink at 320 pt instead of pushing the row wider.
  tile: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing['1'],
    paddingHorizontal: spacing['2'],
    paddingVertical: spacing['1'] + spacing['0.5'],
    borderRadius: radius.md,
    backgroundColor: glass.darkFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.darkBorder,
  },
  tileStacked: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 0 },
  label: { textTransform: 'uppercase', letterSpacing: 0.6 },
  shrink: { flexShrink: 1 },
});
