// One application in the list (website: the row in routes/applications.tsx). The whole card opens the application,
// where the hospital's questions are answered: long forms inside a recycled list lose what was typed (D27).
// Client review 2026-12-12: compact like the website card. The pill sits beside the applied date and a chevron at the
// top right (no pill row of its own), five small numbered dots, and a slim action row in the status colour when the
// candidate has to answer. The status is said once, by the pill: no "Status updated to X" under it.
import { StyleSheet, View } from 'react-native';

import type { Application } from '@/api/schemas/applications';
import { Icon } from '@/components/ui/Icon';
import { LogoTile } from '@/components/ui/LogoTile';
import { pillTones } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { type ActionKind, candidateAction, formatIndianDate } from '../logic/interview';
import { cardUpdateText, statusLabel, statusTone } from '../logic/status';
import { ProgressSegments } from './ProgressSegments';
import { StatusPill } from './StatusPill';

const ACTION_HINTS: Partial<Record<ActionKind, string>> = {
  interview: 'Respond to your interview invitation',
  documents: 'Documents requested: upload them',
  offer: 'Offer letter received: accept or reject',
};

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' } as const;
const CARD_PRESS_SCALE = 0.99;

export function ApplicationCard({
  application: a,
  onPress,
}: {
  application: Application;
  onPress: () => void;
}) {
  const action = candidateAction(a);
  const hint = action ? ACTION_HINTS[action] : undefined;
  const update = cardUpdateText(a.status);
  // The action row wears the pill's colour: one meaning per colour across pill, panel and row.
  const tone = pillTones[statusTone(a.status)];
  const place = a.job.city || a.job.location || '';
  const applied = formatIndianDate(a.appliedOn);
  const testID = `application.row.${a.id}`;
  const joining =
    a.joiningDate && ['JoiningConfirmed', 'Joined', 'Onboarded'].includes(a.status)
      ? formatIndianDate(a.joiningDate)
      : '';
  // R3 a11y P2-13: says what needs an answer and when it was applied for (was "Action needed." only).
  const spoken =
    `${a.job.role} at ${a.job.hospital}, ${statusLabel(a.status)}.` +
    (hint ? ` ${hint}.` : '') +
    (applied ? ` Applied ${applied}.` : '') +
    (joining ? ` Joining on ${joining}.` : '');

  return (
    <PressableScale
      testID={testID}
      pressScale={CARD_PRESS_SCALE}
      accessibilityLabel={spoken}
      onPress={onPress}
      style={styles.card}
    >
      <View style={styles.top}>
        <LogoTile testID={`${testID}.logo`} name={a.job.hospital} uri={a.job.hospitalLogoUrl} size={40} />
        <View style={styles.text}>
          <AppText variant="rowTitle" numberOfLines={2}>
            {a.job.role}
          </AppText>
          <AppText variant="secondary" color="mutedForeground" numberOfLines={2}>
            {place ? `${a.job.hospital} · ${place}` : a.job.hospital}
          </AppText>
          <View testID={`${testID}.meta`} style={styles.meta}>
            <StatusPill testID={`${testID}.status`} status={a.status} />
            {applied ? (
              <AppText variant="caption" color="mutedForeground" tabular style={styles.shrink}>
                {`Applied ${applied}`}
              </AppText>
            ) : null}
          </View>
        </View>
        <Icon testID={`${testID}.chevron`} name={CHEVRON} size={16} tintColor={colors.mutedForeground} />
      </View>

      <View style={styles.progress}>
        <ProgressSegments testID={`application.timeline.${a.id}`} status={a.status} />
        {update ? (
          <AppText variant="secondary" color="mutedForeground">
            {update}
          </AppText>
        ) : null}
        {joining ? (
          <AppText variant="secondary" weight="medium" color="successText" tabular>
            {`Joining on ${joining}`}
          </AppText>
        ) : null}
      </View>

      {hint ? (
        <View testID={`${testID}.action`} style={[styles.action, { backgroundColor: colors[tone.bg] }]}>
          <AppText variant="secondary" weight="semibold" color={tone.fg} numberOfLines={2} style={styles.actionText}>
            {hint}
          </AppText>
          <Icon testID={`${testID}.action.chevron`} name={CHEVRON} size={14} tintColor={colors[tone.fg]} />
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  // D33: the website card (radius 16, faint edge, card shadow), 12 apart.
  card: {
    gap: spacing['3'],
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
    padding: spacing['4'],
    marginHorizontal: spacing['4'],
    marginBottom: spacing['3'],
  },
  top: { flexDirection: 'row', gap: spacing['3'], alignItems: 'flex-start' },
  text: { flexShrink: 1, flexGrow: 1, gap: spacing['0.5'] },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing['2'],
    rowGap: spacing['1'],
    paddingTop: spacing['1'],
  },
  // In a content-sized row `flex: 1` collapses text to zero width on Android; shrink only.
  shrink: { flexShrink: 1 },
  progress: { gap: spacing['2'] },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['2'],
    minHeight: 32,
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['1'],
    borderRadius: radius.sm,
  },
  actionText: { flex: 1 },
});
