import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Job } from '@/api/schemas/jobs';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { LogoTile } from '@/components/ui/LogoTile';
import { Pill } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { formatLPA } from '../logic/format';
import type { MatchedJob } from '../logic/match';
import { MatchRing } from './MatchRing';
import { VerifiedBadge } from './VerifiedBadge';

const SPARKLES = { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' } as const;
const PIN = { ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' } as const;
const CARD_WIDTH = 240;

type Props = {
  jobs: MatchedJob[];
  /** Show "Unlock personalised recommendations" when there is nothing to recommend and the profile is thin. */
  showPrompt: boolean;
  onOpen: (job: Job) => void;
};

/**
 * Website RecommendedRail. D33: a rounded panel with a soft brand wash (website look), the "Matched to your profile"
 * pill and the section header, then white cards with depth that scroll sideways, each with the logo, the match as an
 * animated ring, the hospital with its seal right after the name, the role and one meta line. A single card takes the full
 * content width. The prompt's "Build my CV" button opens the profile form.
 */
export function RecommendedRail({ jobs, showPrompt, onOpen }: Props) {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  // One card alone would leave a third of the row empty: it takes the panel width (16-pt margin + 16-pt padding) instead.
  const cardWidth = jobs.length === 1 ? windowWidth - spacing['4'] * 4 : CARD_WIDTH;
  if (jobs.length === 0) {
    if (!showPrompt) return null;
    return (
      <View testID="recommended.prompt" style={styles.prompt}>
        <Icon name={SPARKLES} tintColor={colors.brand} size={22} />
        <AppText variant="heading" align="center">
          Unlock personalised recommendations
        </AppText>
        <AppText variant="secondary" color="mutedForeground" align="center">
          Complete your profile and we&apos;ll match you to the best roles instantly.
        </AppText>
        <Button
          testID="recommended.build"
          label="Build my CV"
          size="md"
          fullWidth={false}
          haptic="light"
          onPress={() => router.push('/profile-builder')}
        />
      </View>
    );
  }

  return (
    <View testID="recommended.rail" style={styles.section}>
      {/* Website: a soft brand wash from the top-left corner to white. */}
      <LinearGradient
        testID="recommended.rail.wash"
        colors={[colors.brandSoft, colors.surface]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.7, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {/* Website order: the tag, then the heading (side by side they wrapped at 320 pt). */}
      <View style={styles.heading}>
        <Pill testID="recommended.tag" label="Matched to your profile" tone="brand" icon={SPARKLES} />
        <AppText variant="heading">Recommended for you</AppText>
      </View>
      <ScrollView
        testID="recommended.row"
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {jobs.map((j) => (
          <PressableScale
            key={j.id}
            testID={`recommended.job.${j.id}`}
            accessibilityLabel={[
              `${j.role} at ${j.hospital}`,
              j.city,
              formatLPA(j.salaryMin, j.salaryMax),
              `${j.matchPercent}% match`,
            ]
              .filter(Boolean)
              .join(', ')}
            onPress={() => onOpen(j)}
            style={[styles.card, { width: cardWidth }]}
          >
            <View style={styles.cardTop}>
              <LogoTile
                testID={`recommended.logo.${j.id}`}
                name={j.hospital}
                uri={j.hospitalLogoUrl}
                size={40}
              />
              <MatchRing testID={`recommended.match.${j.id}`} value={j.matchPercent} size={40} />
            </View>
            {/* Website: the name wraps (break-words), then the same "Verified" pill as the list cards. */}
            <View style={styles.hospital}>
              <AppText variant="secondary" weight="semibold" numberOfLines={2} style={styles.name}>
                {j.hospital}
              </AppText>
              {j.hospitalVerified ? (
                <View testID={`recommended.verified.${j.id}`}>
                  <VerifiedBadge />
                </View>
              ) : null}
            </View>
            <AppText variant="rowTitle" numberOfLines={2} style={styles.role}>
              {j.role}
            </AppText>
            <View testID={`recommended.meta.${j.id}`} style={styles.meta}>
              <Icon
                testID={`recommended.pin.${j.id}`}
                name={PIN}
                tintColor={colors.mutedForeground}
                size={12}
                style={styles.pin}
              />
              <AppText
                variant="secondary"
                color="mutedForeground"
                numberOfLines={2}
                tabular
                style={styles.shrink}
              >
                {j.city} · {formatLPA(j.salaryMin, j.salaryMax)}
              </AppText>
            </View>
          </PressableScale>
        ))}
      </ScrollView>
    </View>
  );
}

/** How far `shadows.card` (0 10px 28px -10px) reaches below a card. */
const CARD_SHADOW_REACH = 28;

const styles = StyleSheet.create({
  // Website RecommendedRail panel: rounded, faint edge, soft brand wash, card shadow.
  section: {
    marginHorizontal: spacing['4'],
    marginTop: spacing['5'],
    paddingTop: spacing['4'],
    // The row's own bottom padding holds the card shadow; panel padding here would only add a seam below it.
    paddingBottom: 0,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
    overflow: 'hidden',
  },
  heading: {
    gap: spacing['2'],
    paddingHorizontal: spacing['4'],
    paddingBottom: spacing['1'],
  },
  shrink: { flexShrink: 1 },
  // Vertical room so the card shadows are not clipped by the scroll view: shadows.card reaches 28 pt below a card.
  row: {
    gap: spacing['3'],
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['3'],
    paddingBottom: CARD_SHADOW_REACH,
  },
  // Own width up to the full line (wraps there); flexShrink squeezed a long name to "H.." at large text.
  name: { maxWidth: '100%' },
  card: {
    gap: spacing['1'],
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    padding: spacing['4'],
    boxShadow: shadows.card,
  },
  role: { marginTop: spacing['1'] },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing['3'],
  },
  hospital: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing['1'] + spacing['0.5'],
    rowGap: 2,
  },
  meta: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing['1'] },
  // Centres the 12-pt pin on the first 16-pt line when the meta wraps.
  pin: { marginTop: 2 },
  prompt: {
    gap: spacing['2'],
    alignItems: 'center',
    marginHorizontal: spacing['4'],
    marginTop: spacing['5'],
    borderRadius: radius.md,
    backgroundColor: colors.brandSoft,
    padding: spacing['5'],
  },
});
