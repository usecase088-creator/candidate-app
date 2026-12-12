import { LinearGradient } from 'expo-linear-gradient';
import { type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Pill, type PillTone } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { SearchField } from '@/components/ui/SearchField';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppText } from '@/components/ui/Text';
import { colors, glass, gradients, radius, shadows, spacing, touchSlop } from '@/theme/tokens';

import { type DeadlineInfo } from '../../logic/deadline';

const DEADLINE_TONE: Record<DeadlineInfo['kind'], PillTone> = {
  none: 'neutral',
  open: 'neutral',
  soon: 'warning',
  expired: 'error',
};

const CALENDAR = { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' } as const;
const EXTERNAL = { ios: 'arrow.up.right.square', android: 'open_in_new', web: 'open_in_new' } as const;

export type ListingStat = { id: string; label: string; value: number };

/**
 * D33 hero band (website gov-jobs.tsx / foreign-jobs.tsx): the page gradient, a dark-glass icon tile beside the
 * subtitle, and the stats (white 20/600 tabular numbers over muted captions) under a faint rule. The native stack
 * header keeps the title. testIDs: `{testID}.hero`, `{testID}.stats`, `{testID}.stat.{id}`.
 */
export function ListingHero({
  testID,
  tone,
  icon,
  subtitle,
  stats,
}: {
  testID: string;
  tone: 'gov' | 'intl';
  icon: SymbolViewProps['name'];
  subtitle: string;
  stats: readonly ListingStat[] | null;
}) {
  const g = gradients[tone];
  return (
    <LinearGradient
      testID={`${testID}.hero`}
      colors={g.colors}
      locations={g.locations}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.hero}
    >
      <View style={styles.heroTop}>
        <View style={styles.heroTile}>
          <Icon name={icon} size={24} tintColor={colors.primaryForeground} />
        </View>
        <AppText variant="body" color="primaryForegroundMuted" style={styles.heroSubtitle}>
          {subtitle}
        </AppText>
      </View>
      {stats ? (
        <View testID={`${testID}.stats`} style={styles.strip}>
          {stats.map((s) => (
            <View
              key={s.id}
              accessible
              accessibilityLabel={`${s.value} ${s.label}`}
              accessibilityRole="text"
              style={styles.cell}
            >
              <AppText
                testID={`${testID}.stat.${s.id}`}
                variant="title"
                color="primaryForeground"
                accessibilityRole="text"
                tabular
                numberOfLines={1}
              >
                {String(s.value)}
              </AppText>
              {/* Capped at 1.15: at font scale 2 "Open-ended" / "With Sponsorship" broke mid-word in a third of 320 pt. */}
              <AppText
                variant="caption"
                color="primaryForegroundMuted"
                numberOfLines={2}
                maxFontSizeMultiplier={1.15}
              >
                {s.label}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </LinearGradient>
  );
}

/**
 * Deadline as a pill (D32): "No deadline" and an open date are neutral, 7 days or fewer is amber with the
 * "{n}d left" badge text in the pill and the date beside it, expired is red ("Expired · date").
 */
export function DeadlinePill({ testID, info }: { testID: string; info: DeadlineInfo }) {
  const tone = DEADLINE_TONE[info.kind];
  return (
    <View style={styles.deadline}>
      <Pill testID={testID} tone={tone} icon={CALENDAR} label={info.badge ?? info.text} tabular />
      {info.badge ? (
        <AppText variant="secondary" color="amberText" tabular numberOfLines={1}>
          {info.text}
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * Client review 2026-12-12: the search sits in the same white website card as on Home and Search (one look), the
 * field a line inside it. testIDs `{testID}.card`, `{testID}` (the input), `{testID}.field`.
 */
export function ListingSearch({
  testID,
  placeholder,
  accessibilityLabel,
  value,
  onChangeText,
}: {
  testID: string;
  placeholder: string;
  accessibilityLabel: string;
  value: string;
  onChangeText: (text: string) => void;
}) {
  return (
    <Card testID={`${testID}.card`} padding="none" style={styles.searchCard}>
      <SearchField
        testID={testID}
        placeholder={placeholder}
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={onChangeText}
        inCard
      />
    </Card>
  );
}

/** Drawn height of the apply pill; hitSlop brings the target to 44. */
const APPLY_HEIGHT = 30;

/**
 * The row's only action, the website pill (gov-jobs.tsx "View / Apply ↗", green; foreign-jobs.tsx "Apply ↗", indigo):
 * a raised gradient pill with 11/700 text and an external-link glyph. Once the deadline has passed it is the website's
 * grey pill, disabled. testIDs `{testID}`, `{testID}.fill` (the gradient, live only), `{testID}.icon`.
 */
export function ListingApplyButton({
  testID,
  label,
  tone,
  accessibilityLabel,
  disabled,
  onPress,
}: {
  testID: string;
  label: string;
  tone: 'gov' | 'intl';
  accessibilityLabel: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const g = tone === 'gov' ? gradients.govApply : gradients.intlApply;
  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      pressScale={0.96}
      hitSlop={touchSlop(APPLY_HEIGHT)}
      onPress={onPress}
      style={[styles.apply, disabled ? styles.applyOff : tone === 'gov' ? styles.applyGov : styles.applyIntl]}
    >
      {disabled ? null : (
        <LinearGradient
          testID={`${testID}.fill`}
          colors={g.colors}
          locations={g.locations}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      <AppText
        variant="caption"
        weight="bold"
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        style={{ color: disabled ? colors.placeholder : colors.surface }}
      >
        {label}
      </AppText>
      <Icon
        testID={`${testID}.icon`}
        name={EXTERNAL}
        size={12}
        tintColor={disabled ? colors.placeholder : colors.surface}
      />
    </PressableScale>
  );
}

/**
 * Skeleton rows with the shape of a listing row (eyebrow, title, deadline pill) so nothing jumps when the data
 * lands. One "Loading" announcement for the group; testIDs `{testID}`, `{testID}.{i}`.
 */
export function ListingSkeleton({
  testID,
  count = 3,
  tall,
}: {
  testID: string;
  count?: number;
  tall?: boolean;
}) {
  return (
    <View testID={testID} accessible accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} testID={`${testID}.${i}`} style={styles.skeletonRow}>
          <View style={styles.skeletonLines}>
            <Skeleton width="65%" height={16} />
            <Skeleton width="45%" height={15} />
            {tall ? <Skeleton width="35%" height={15} /> : null}
            <View style={styles.skeletonPills}>
              <Skeleton width={96} height={22} radius={radius.full} />
              {tall ? <Skeleton width={72} height={22} radius={radius.full} /> : null}
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Footer line: "Showing n of m ... listings · Managed by ApronHanger". */
export function ListingFooter({
  testID,
  shown,
  total,
  noun,
}: {
  testID: string;
  shown: number;
  total: number;
  noun: string;
}) {
  return (
    <AppText testID={testID} variant="secondary" color="mutedForeground" align="center" style={styles.footer}>
      {/* Non-breaking spaces keep "listings · Managed by ApronHanger" together: at 360 pt it orphaned "ApronHanger"
          (round 2), then left the "·" hanging at a line end (round 3). */}
      {`Showing ${shown} of ${total} ${noun} listings\u00A0·\u00A0Managed\u00A0by\u00A0ApronHanger`}
    </AppText>
  );
}

/**
 * D33: each gov / international listing is its own website card (white, radius 16, faint edge, soft shadow, 12
 * apart). Client review 2026-12-12: the text runs full width and the deadline and the apply pill share the last row.
 */
export const listingRowStyles = StyleSheet.create({
  row: {
    gap: spacing['1'] + spacing['0.5'],
    minHeight: 64,
    marginHorizontal: spacing['4'],
    marginBottom: spacing['3'],
    paddingHorizontal: spacing['4'],
    paddingVertical: spacing['3'],
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    boxShadow: shadows.card,
  },
  text: { gap: spacing['1'] },
  pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing['2'], marginTop: 2 },
  /** Deadline (left) and the apply pill (right); they wrap onto two lines at large text. */
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing['2'],
    marginTop: spacing['1'],
  },
});

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['5'],
    paddingBottom: spacing['5'],
    gap: spacing['4'],
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing['3'] },
  heroTile: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.darkFill,
    borderWidth: 1,
    borderColor: glass.darkBorder,
  },
  heroSubtitle: { flex: 1 },
  strip: {
    flexDirection: 'row',
    gap: spacing['4'],
    paddingTop: spacing['4'],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: glass.darkBorder,
  },
  cell: { flex: 1, gap: 2 },
  deadline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing['2'] },
  searchCard: { overflow: 'hidden' },
  // Website: px-3.5 py-1.5, rounded-full, raised with a tinted shadow (none once expired).
  apply: {
    height: APPLY_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['1'],
    paddingHorizontal: spacing['3'] + spacing['0.5'],
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  applyGov: { backgroundColor: gradients.govApply.colors[0], boxShadow: shadows.govApply },
  applyIntl: { backgroundColor: gradients.intlApply.colors[0], boxShadow: shadows.intlApply },
  applyOff: { backgroundColor: colors.fill },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing['3'],
    marginHorizontal: spacing['4'],
    marginBottom: spacing['3'],
    paddingVertical: spacing['3'],
    paddingHorizontal: spacing['4'],
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
  },
  skeletonLines: { flex: 1, gap: spacing['2'] },
  skeletonPills: { flexDirection: 'row', gap: spacing['2'] },
  footer: { paddingHorizontal: spacing['4'], paddingTop: spacing['4'], paddingBottom: spacing['2'] },
});
