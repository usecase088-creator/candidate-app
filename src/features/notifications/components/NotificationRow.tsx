import { StyleSheet, View } from 'react-native';

import type { AppNotification } from '@/api/schemas/notifications';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { NOTIFICATION_ICONS, notificationKind } from '../notificationKind';
import { relativeTime } from '../relativeTime';

const CIRCLE = 36;
const DOT = 8;

/**
 * D32 notification row (72 pt): icon circle by kind with a brand dot while unread, semibold title + relative time on
 * one line, message in two muted lines. Press feedback through PressableScale; the whole row is one spoken element.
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
        {!item.read ? <View testID={`${testID}.dot`} style={styles.dot} /> : null}
      </View>
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <AppText
            testID={`${testID}.title`}
            weight={item.read ? 'medium' : 'semibold'}
            numberOfLines={2}
            style={styles.title}
          >
            {item.title}
          </AppText>
          <AppText
            testID={`${testID}.time`}
            variant="caption"
            color="mutedForeground"
            tabular
            numberOfLines={1}
          >
            {relativeTime(item.createdAt)}
          </AppText>
        </View>
        <AppText testID={`${testID}.message`} variant="secondary" color="mutedForeground" numberOfLines={2}>
          {item.message}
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
  dot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: DOT,
    height: DOT,
    borderRadius: radius.full,
    backgroundColor: colors.brand,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  text: { flex: 1, gap: spacing['0.5'] },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  title: { flex: 1 },
});
