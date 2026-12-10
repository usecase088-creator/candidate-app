import { StyleSheet, View } from 'react-native';

import type { AppNotification } from '@/api/schemas/notifications';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { NOTIFICATION_ICONS, notificationKind } from '../notificationKind';
import { relativeTime } from '../relativeTime';

const CIRCLE = 36;
/** Website NotificationsMenu: h-1.5 w-1.5 brand dot at the end of the title line. */
const DOT = 6;

/**
 * Notification card (D32 icon circle by kind; D33 website NotificationsMenu text): title with a small brand dot at its
 * end while unread, the message in two muted lines, then the relative time. Press feedback through PressableScale;
 * the whole row is one spoken element.
 */
export function NotificationRow({ item, onPress }: { item: AppNotification; onPress: () => void }) {
  const testID = `notifications.item.${item.id}`;
  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={`${item.read ? '' : 'Unread. '}${item.title}. ${item.message}`}
      pressScale={0.98}
      onPress={onPress}
      style={styles.row}
    >
      <View style={styles.circle}>
        <Icon
          testID={`${testID}.icon`}
          name={NOTIFICATION_ICONS[notificationKind(item)]}
          size={18}
          tintColor={colors.brand}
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
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: radius.full,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: DOT, height: DOT, borderRadius: radius.full, backgroundColor: colors.brand },
  text: { flex: 1, gap: spacing['0.5'] },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  title: { flex: 1 },
  time: { marginTop: spacing['0.5'] },
});
