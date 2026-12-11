import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, MIN_TOUCH, radius, spacing } from '@/theme/tokens';

import { useUnreadCount } from '../hooks/useNotifications';

const BADGE = 18;

/** The bell in the top bar (website Navbar): unread count on a brand badge (D32), opens the notifications list. */
export function NotificationBell() {
  const router = useRouter();
  const unread = useUnreadCount() ?? 0;
  const count = unread > 99 ? '99+' : String(unread);
  return (
    <PressableScale
      testID="topbar.notifications"
      accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      hitSlop={4}
      onPress={() => router.push('/notifications')}
      style={styles.button}
    >
      <Icon
        name={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
        tintColor={colors.foreground}
        size={24}
      />
      {unread > 0 ? (
        <View testID="topbar.notifications.badge" style={styles.badge} accessible={false}>
          <AppText
            testID="topbar.notifications.count"
            variant="caption"
            weight="semibold"
            color="brandForeground"
            maxFontSizeMultiplier={1}
            allowFontScaling={false}
            numberOfLines={1}
            style={styles.count}
          >
            {count}
          </AppText>
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
  badge: {
    position: 'absolute',
    top: spacing['1'],
    right: spacing['1'],
    // A fixed 18-pt dot (round 2: minHeight let it grow into a tall blob over the bell at font scale 2). The digit does
    // not scale and its 13-pt line fits inside the ring, so it is not clipped either; only the width grows.
    height: BADGE,
    minWidth: BADGE,
    paddingHorizontal: spacing['1'],
    borderRadius: radius.full,
    backgroundColor: colors.brand,
    borderWidth: 1.5,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { includeFontPadding: false, textAlignVertical: 'center', fontSize: 11, lineHeight: 13 },
});
