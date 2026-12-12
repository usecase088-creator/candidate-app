import { StyleSheet, View } from 'react-native';

import type { AppNotification } from '@/api/schemas/notifications';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { type ColorToken, colors, radius, shadows, spacing } from '@/theme/tokens';

import { NOTIFICATION_ICONS, type NotificationKind, notificationKind } from '../notificationKind';
import { relativeTime } from '../relativeTime';

const TILE = 36;

/** Round 2 review: the tile wears its kind's status colour (D34 website colours: interview indigo, documents amber, offer green). */
const KIND_TONES: Record<NotificationKind, { bg: ColorToken; fg: ColorToken }> = {
  interview: { bg: 'indigoSoft', fg: 'indigoText' },
  documents: { bg: 'amberSoft', fg: 'amberText' },
  offer: { bg: 'successSoft', fg: 'successText' },
  application: { bg: 'brandSoft', fg: 'brand' },
  other: { bg: 'brandSoft', fg: 'brand' },
};
/** Website NotificationsMenu: h-1.5 w-1.5 brand dot at the end of the title line. */
const DOT = 6;

/**
 * Notification card (icon tile by kind, in its status colour; D33 website NotificationsMenu text): title with a small brand dot at its
 * end while unread, the message in two muted lines, then the relative time. Press feedback through PressableScale;
 * the whole row is one spoken element.
 */
export function NotificationRow({ item, onPress }: { item: AppNotification; onPress: () => void }) {
  const testID = `notifications.item.${item.id}`;
  const kind = notificationKind(item);
  const tone = KIND_TONES[kind];
  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={`${item.read ? '' : 'Unread. '}${item.title}. ${item.message}`}
      pressScale={0.98}
      onPress={onPress}
      style={styles.row}
    >
      <View testID={`${testID}.tile`} style={[styles.tile, { backgroundColor: colors[tone.bg] }]}>
        <Icon
          testID={`${testID}.icon`}
          name={NOTIFICATION_ICONS[kind]}
          size={18}
          tintColor={colors[tone.fg]}
        />
      </View>
      <View style={styles.text}>
        <View testID={`${testID}.titleLine`} style={styles.titleLine}>
          <AppText
            testID={`${testID}.title`}
            weight={item.read ? 'medium' : 'semibold'}
            numberOfLines={2}
            style={styles.title}
          >
            {item.title}
          </AppText>
          {!item.read ? <View testID={`${testID}.dot`} style={styles.dot} /> : null}
        </View>
        <AppText testID={`${testID}.message`} variant="secondary" color="mutedForeground" numberOfLines={2}>
          {item.message}
        </AppText>
        <AppText
          testID={`${testID}.time`}
          variant="caption"
          weight="regular"
          color="mutedForeground"
          tabular
          numberOfLines={1}
          style={styles.time}
        >
          {relativeTime(item.createdAt)}
        </AppText>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  // D33: one website card per notification (white, radius 16, faint edge, card shadow), 12 apart.
  row: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing['3'],
    paddingHorizontal: spacing['4'],
    paddingVertical: spacing['3'],
    marginHorizontal: spacing['4'],
    marginBottom: spacing['3'],
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    boxShadow: shadows.card,
  },
  // A rounded square like every other icon and logo tile in the app (it was the only circle).
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: DOT, height: DOT, borderRadius: radius.full, backgroundColor: colors.brand },
  text: { flex: 1, gap: spacing['0.5'] },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  title: { flex: 1 },
  time: { marginTop: spacing['0.5'] },
});
