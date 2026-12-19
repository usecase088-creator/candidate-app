import { StyleSheet, View } from 'react-native';

import { Skeleton } from '@/components/ui/Skeleton';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

/**
 * Placeholder with the shape of the D33 job card (JobRow) while the list loads. `fill`: stretch over a real row
 * (the skeleton hand-off overlay) instead of bringing its own bottom margin.
 */
export function JobCardSkeleton({ testID, fill = false }: { testID?: string; fill?: boolean }) {
  return (
    <View testID={testID} style={[styles.card, fill && styles.fill]}>
      <View style={styles.top}>
        <Skeleton width={40} height={40} radius={radius.sm} />
        <View style={styles.lines}>
          <Skeleton width="70%" height={12} />
          <Skeleton width="45%" height={12} />
        </View>
      </View>
      <Skeleton width="60%" height={14} />
      <Skeleton width="35%" height={12} />
      <View style={styles.pills}>
        <Skeleton width={64} height={22} radius={radius.full} />
        <Skeleton width={56} height={22} radius={radius.full} />
        <Skeleton width={84} height={22} radius={radius.full} />
      </View>
      <View style={styles.bottom}>
        <Skeleton width={36} height={11} />
        <Skeleton width={92} height={32} radius={radius.sm} />
      </View>
    </View>
  );
}

/** Three cards, for list screens. testIDs: `{testID}`, `{testID}.0` ... */
export function JobListSkeleton({ testID }: { testID: string }) {
  return (
    <View testID={testID}>
      {[0, 1, 2].map((i) => (
        <JobCardSkeleton key={i} testID={`${testID}.${i}`} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, marginBottom: 0, overflow: 'hidden' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    boxShadow: shadows.card,
    padding: spacing['4'],
    marginBottom: spacing['3'],
    gap: spacing['3'],
  },
  top: { flexDirection: 'row', gap: spacing['3'], alignItems: 'center' },
  lines: { flex: 1, gap: spacing['2'] },
  pills: { flexDirection: 'row', gap: spacing['2'] },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing['3'],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
});
