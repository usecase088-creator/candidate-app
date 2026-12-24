// Client 2026-12-21: "Top companies - few highest job posts companies" on the landing page. A horizontal rail of the
// hospitals with the most open roles, worked out from the jobs already loaded (logic/homeRails.ts). A tap searches
// that hospital. Nothing to show unless there is something to compare (logic/homeRails.ts). The logo is a LogoTile
// (building icon until the logo loads, and again if it fails; client-eye review 2026-12-25).
import { ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { LogoTile } from '@/components/ui/LogoTile';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import type { TopHospital } from '../../logic/homeRails';

const VERIFIED = { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' } as const;
const CARD_WIDTH = 148;

export function TopHospitalsRail({
  hospitals,
  onOpen,
}: {
  hospitals: readonly TopHospital[];
  onOpen: (name: string) => void;
}) {
  if (hospitals.length === 0) return null;
  return (
    <View testID="home.topHospitals" style={styles.wrap}>
      <View style={styles.heading}>
        <AppText variant="heading" accessibilityRole="header">
          Top hospitals
        </AppText>
        <AppText variant="secondary" color="mutedForeground">
          Most open roles right now
        </AppText>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rail}
        testID="home.topHospitals.rail"
      >
        {hospitals.map((h) => (
          <PressableScale
            key={h.id}
            testID={`home.topHospitals.item.${h.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${h.name}, ${roles(h.openJobs)}${h.verified ? ', verified' : ''}. Search its jobs`}
            onPress={() => onOpen(h.name)}
            style={styles.card}
          >
            <LogoTile testID={`home.topHospitals.item.${h.id}.logo`} name={h.name} uri={h.logoUrl} size={40} />
            <View style={styles.nameRow}>
              <AppText variant="rowTitle" numberOfLines={2} style={styles.name}>
                {h.name}
              </AppText>
              {h.verified ? <Icon name={VERIFIED} tintColor={colors.brand} size={14} /> : null}
            </View>
            <AppText variant="caption" color="mutedForeground" numberOfLines={1}>
              {roles(h.openJobs)}
            </AppText>
          </PressableScale>
        ))}
      </ScrollView>
    </View>
  );
}

const roles = (n: number) => `${n} open ${n === 1 ? 'role' : 'roles'}`;

const styles = StyleSheet.create({
  wrap: { paddingTop: spacing['5'] },
  heading: { paddingHorizontal: spacing['4'], gap: spacing['0.5'], paddingBottom: spacing['3'] },
  // Room under the cards so the scroll view does not cut their shadow off (seen on the phone 2026-12-25).
  rail: { paddingHorizontal: spacing['4'], paddingBottom: spacing['3'], gap: spacing['3'] },
  card: {
    width: CARD_WIDTH,
    padding: spacing['3'],
    gap: spacing['2'],
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing['1'] },
  name: { flex: 1 },
});
