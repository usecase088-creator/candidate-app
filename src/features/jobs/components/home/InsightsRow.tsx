// Client 2026-12-21: "views on your profile (recruiters who searched for the applicant or opened his CV)" and "how your
// applies match your profile in the last 7 days" on the landing page. Two tiles under the hero from
// GET /api/candidates/me/insights. A backend without the endpoint, an error, or a guest: no row.
import { useRouter } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppText } from '@/components/ui/Text';
import { colors, fontSizes, radius, shadows, spacing } from '@/theme/tokens';

import { INSIGHTS_DAYS, useInsights } from '../../insightsApi';

const EYE = { ios: 'eye', android: 'visibility', web: 'visibility' } as const;
const TARGET = { ios: 'scope', android: 'track_changes', web: 'track_changes' } as const;
/** Above this font scale the two tiles stack (two columns broke at 320 pt). */
const STACK_FONT_SCALE = 1.3;
const TILE_HEIGHT = 84;

export function InsightsRow({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const { fontScale } = useWindowDimensions();
  const q = useInsights(signedIn);
  if (!signedIn || q.isError) return null;
  const stacked = fontScale > STACK_FONT_SCALE;
  if (q.isPending) {
    return (
      <View testID="home.insights.loading" style={[styles.row, stacked && styles.stacked]}>
        <Skeleton testID="home.insights.loading.a" width="100%" height={TILE_HEIGHT} radius={radius.card} />
        <Skeleton testID="home.insights.loading.b" width="100%" height={TILE_HEIGHT} radius={radius.card} />
      </View>
    );
  }
  const { views, applications } = q.data;
  const delta = views.total - views.previousTotal;
  const viewsCaption =
    views.total > 0
      ? `${delta >= 0 ? '+' : ''}${delta} vs last week · ${INSIGHTS_DAYS} days`
      : `No views yet · last ${INSIGHTS_DAYS} days`;
  const applied = applications.applied;
  const appliesCaption =
    applied > 0
      ? `${applied} ${applied === 1 ? 'apply' : 'applies'} · avg match`
      : `No applies in ${INSIGHTS_DAYS} days`;
  return (
    <View testID="home.insights" style={[styles.row, stacked && styles.stacked]}>
      <Tile
        testID="home.insights.views"
        icon={EYE}
        label="Profile views"
        value={String(views.total)}
        caption={viewsCaption}
        accessibilityLabel={`Profile views, ${views.total} in the last ${INSIGHTS_DAYS} days. Opens your profile`}
        onPress={() => router.push('/my-profile')}
      />
      <Tile
        testID="home.insights.applies"
        icon={TARGET}
        label="Applies matched"
        value={applications.matchAverage == null ? '—' : `${Math.round(applications.matchAverage)}%`}
        caption={appliesCaption}
        accessibilityLabel={`Applies matched, ${
          applications.matchAverage == null ? 'no applies' : `${Math.round(applications.matchAverage)} percent average`
        } in the last ${INSIGHTS_DAYS} days. Opens My jobs`}
        onPress={() => router.navigate('/applications')}
      />
    </View>
  );
}

function Tile({
  testID,
  icon,
  label,
  value,
  caption,
  accessibilityLabel,
  onPress,
}: {
  testID: string;
  icon: typeof EYE | typeof TARGET;
  label: string;
  value: string;
  caption: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={styles.tile}
    >
      <View style={styles.head}>
        <View style={styles.iconCircle}>
          <Icon name={icon} tintColor={colors.brand} size={14} />
        </View>
        <AppText variant="caption" color="mutedForeground" numberOfLines={1} style={styles.shrink}>
          {label}
        </AppText>
      </View>
      <AppText testID={`${testID}.value`} weight="bold" tabular maxFontSizeMultiplier={1.3} style={styles.value}>
        {value}
      </AppText>
      <AppText variant="caption" color="mutedForeground" numberOfLines={2} maxFontSizeMultiplier={1.5}>
        {caption}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing['3'], paddingHorizontal: spacing['4'], paddingTop: spacing['4'] },
  stacked: { flexDirection: 'column' },
  tile: {
    flex: 1,
    minHeight: TILE_HEIGHT,
    padding: spacing['3'],
    gap: spacing['1'],
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  iconCircle: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shrink: { flexShrink: 1 },
  value: { ...fontSizes['2xl'], color: colors.foreground },
});
