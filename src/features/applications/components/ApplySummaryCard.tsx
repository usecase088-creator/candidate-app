// Apply with my profile: what the hospital gets (phone check 2026-12-20: the screen was mostly empty between the job and
// the buttons). The saved profile in short (name, headline and years, place, email, phone, attached documents) and a
// link to fix it before sending. testIDs: `apply.summary`, `apply.summary.edit`.
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { CandidateMe } from '@/api/schemas/candidate';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { headlineOf } from '@/features/cv/cvModel';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

const ICONS = {
  person: { ios: 'person', android: 'person', web: 'person' },
  work: { ios: 'stethoscope', android: 'stethoscope', web: 'stethoscope' },
  place: { ios: 'mappin', android: 'location_on', web: 'location_on' },
  mail: { ios: 'envelope', android: 'mail', web: 'mail' },
  phone: { ios: 'phone', android: 'call', web: 'call' },
  docs: { ios: 'paperclip', android: 'attach_file', web: 'attach_file' },
} as const;

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function ApplySummaryCard({ me }: { me: CandidateMe }) {
  const router = useRouter();
  const p = (me.profile ?? {}) as Record<string, unknown>;
  const years = typeof p.yearsExperience === 'number' && p.yearsExperience > 0 ? p.yearsExperience : null;
  const work = [headlineOf(p), years ? `${years} yrs experience` : ''].filter(Boolean).join(' · ');
  const place = [text(p.city), text(p.state)].filter(Boolean).join(', ') || text(me.location);
  const docs = me.supportingDocuments?.length ?? 0;
  const rows = [
    { key: 'person', icon: ICONS.person, value: text(p.name) || text(me.name) },
    { key: 'work', icon: ICONS.work, value: work },
    { key: 'place', icon: ICONS.place, value: place },
    // One line, shortened in the middle: at font scale 2.0 the address broke into three pieces.
    { key: 'mail', icon: ICONS.mail, value: text(p.email) || text(me.email), oneLine: true },
    { key: 'phone', icon: ICONS.phone, value: text(p.phone) || text(me.phone) },
    {
      key: 'docs',
      icon: ICONS.docs,
      value: docs > 0 ? `${docs} ${docs === 1 ? 'document' : 'documents'} attached` : '',
    },
  ].filter((r) => r.value);

  return (
    <View testID="apply.summary" style={styles.card}>
      <View style={styles.head}>
        <AppText variant="rowTitle" accessibilityRole="header" style={styles.title}>
          Sent with your application
        </AppText>
        <PressableScale
          testID="apply.summary.edit"
          accessibilityRole="link"
          accessibilityLabel="Edit profile"
          hitSlop={8}
          onPress={() => router.push('/my-profile')}
        >
          <AppText variant="secondary" weight="semibold" color="brand">
            Edit profile
          </AppText>
        </PressableScale>
      </View>
      {rows.map((r) => (
        <View key={r.key} style={styles.row}>
          <Icon name={r.icon} size={16} tintColor={colors.mutedForeground} />
          <AppText
            variant="secondary"
            style={styles.value}
            numberOfLines={'oneLine' in r ? 1 : undefined}
            ellipsizeMode={'oneLine' in r ? 'middle' : undefined}
          >
            {r.value}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
    padding: spacing['4'],
    gap: spacing['2'],
  },
  head: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing['2'],
    marginBottom: spacing['1'],
  },
  title: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing['3'] },
  value: { flexShrink: 1 },
});
