import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import type { NextUp } from '../../logic/nextUp';
import { useOpenLink } from '../listings/useOpenLink';

const CALENDAR = { ios: 'calendar', android: 'event', web: 'event' } as const;
const OFFER = { ios: 'envelope.open', android: 'drafts', web: 'drafts' } as const;
const ICON_TILE = 40;

/**
 * D36 item 17: "Interview tomorrow, 11:00 am · Join" or "Offer received · View" at the top of Home. The text opens the
 * application; the button beside it joins the meeting (a virtual interview with a link) or opens the application.
 * Two separate targets, never nested. testIDs `home.next`, `home.next.open`, `home.next.action`.
 */
export function NextUpCard({ next }: { next: NextUp }) {
  const router = useRouter();
  const openLink = useOpenLink();
  const openApplication = () => router.push({ pathname: '/application/[id]', params: { id: next.id } });
  const joinUrl = next.kind === 'interview' ? next.joinUrl : null;
  const needsAnswer = next.kind === 'interview' && next.needsAnswer;

  return (
    <View testID="home.next" style={styles.card}>
      <PressableScale
        testID="home.next.open"
        accessibilityRole="button"
        accessibilityLabel={`${next.title}, ${next.subtitle}. Open the application`}
        pressScale={0.98}
        onPress={openApplication}
        style={styles.body}
      >
        <View style={styles.tile}>
          <Icon name={next.kind === 'interview' ? CALENDAR : OFFER} tintColor={colors.brand} size={20} />
        </View>
        <View style={styles.text}>
          {/* No line limit: at font scale 2.0 the time was cut ("11:00 .."), and the time is the point. */}
          <AppText variant="rowTitle">{next.title}</AppText>
          <AppText variant="secondary" color="mutedForeground" numberOfLines={3}>
            {next.subtitle}
          </AppText>
        </View>
      </PressableScale>
      <Button
        testID="home.next.action"
        label={joinUrl ? 'Join' : needsAnswer ? 'Respond' : 'View'}
        accessibilityLabel={
          joinUrl
            ? 'Join the interview meeting'
            : needsAnswer
              ? 'Respond to the interview'
              : 'View the application'
        }
        size="sm"
        fullWidth={false}
        onPress={joinUrl ? () => openLink(joinUrl) : openApplication}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing['3'],
    marginHorizontal: spacing['4'],
    marginTop: spacing['4'],
    padding: spacing['3'],
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  body: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 200,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['3'],
  },
  tile: {
    width: ICON_TILE,
    height: ICON_TILE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.brandSoft,
  },
  text: { flex: 1, gap: spacing['0.5'] },
});
