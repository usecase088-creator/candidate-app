import { ScrollView, StyleSheet, View } from 'react-native';

import type { Job } from '@/api/schemas/jobs';
import { LogoTile } from '@/components/ui/LogoTile';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

const CARD_WIDTH = 200;
/** How far `shadows.card` reaches below a card (kept inside the scroll view so it is not clipped). */
const CARD_SHADOW_REACH = 28;

/**
 * D36 item 16: "Continue where you left off", the jobs the user opened last (newest first), as small cards that
 * scroll sideways. testIDs `home.recent`, `home.recent.job.{id}`.
 */
export function RecentRail({ jobs, onOpen }: { jobs: readonly Job[]; onOpen: (job: Job) => void }) {
  if (jobs.length === 0) return null;
  return (
    <View testID="home.recent" style={styles.section}>
      <AppText variant="heading" accessibilityRole="header" style={styles.title}>
        Continue where you left off
      </AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {jobs.map((j) => (
          <PressableScale
            key={j.id}
            testID={`home.recent.job.${j.id}`}
            accessibilityLabel={`${j.role} at ${j.hospital}`}
            onPress={() => onOpen(j)}
            style={styles.card}
          >
            <LogoTile
              testID={`home.recent.logo.${j.id}`}
              name={j.hospital}
              uri={j.hospitalLogoUrl}
              size={40}
            />
            <View style={styles.text}>
              <AppText variant="secondary" weight="semibold" numberOfLines={2}>
                {j.role}
              </AppText>
              <AppText variant="caption" color="mutedForeground" numberOfLines={1}>
                {j.hospital}
              </AppText>
            </View>
          </PressableScale>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing['5'] },
  title: { paddingHorizontal: spacing['4'] },
  row: {
    gap: spacing['3'],
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['3'],
    paddingBottom: CARD_SHADOW_REACH - spacing['3'],
  },
  card: {
    width: CARD_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['3'],
    padding: spacing['3'],
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  text: { flex: 1, gap: spacing['0.5'] },
});
