// "Applying for" card at the top of every apply screen (website: routes/apply.$jobId.index.tsx). Client review
// 2026-12-12: the website's white bordered card (it floated on the page): small uppercase label, logo tile 40, role,
// hospital line muted, one "Verified Hospital" pill.
import { StyleSheet, View } from 'react-native';

import type { Job } from '@/api/schemas/jobs';
import { LogoTile } from '@/components/ui/LogoTile';
import { Pill } from '@/components/ui/Pill';
import { AppText } from '@/components/ui/Text';
import { colors, fontSizes, radius, shadows, spacing } from '@/theme/tokens';

import { hospitalLine } from '../logic/hospitalLine';

const SEAL = { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' } as const;

export function ApplyingForCard({ job, testID = 'apply.job' }: { job: Job; testID?: string }) {
  return (
    <View testID={testID} style={styles.row}>
      <LogoTile testID={`${testID}.logo`} name={job.hospital} uri={job.hospitalLogoUrl} size={40} />
      <View style={styles.text}>
        <AppText
          variant="caption"
          weight="medium"
          color="mutedForeground"
          accessibilityLabel="Applying for"
          style={styles.label}
        >
          Applying for
        </AppText>
        <AppText variant="rowTitle" accessibilityRole="header" numberOfLines={2}>
          {job.role}
        </AppText>
        <AppText variant="secondary" color="mutedForeground" numberOfLines={2}>
          {hospitalLine(job.hospital, job.location)}
        </AppText>
        {job.hospitalVerified ? (
          <View style={styles.pill}>
            <Pill testID={`${testID}.verified`} label="Verified Hospital" tone="brand" icon={SEAL} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing['3'],
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
    padding: spacing['4'],
  },
  // Website "text-xs font-medium uppercase tracking-wider".
  label: { textTransform: 'uppercase', letterSpacing: 0.06 * fontSizes.xs.fontSize },
  text: { flexShrink: 1, flexGrow: 1, gap: spacing['0.5'] },
  pill: { paddingTop: spacing['1'] },
});
