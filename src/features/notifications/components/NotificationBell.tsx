import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, glass, hero, MIN_TOUCH, radius, spacing } from '@/theme/tokens';

import { useUnreadCount } from '../hooks/useNotifications';

const BADGE = 18;
const RING = 36;

/** The bell in the top bar (website Navbar + NotificationsMenu): unread count on a brand badge (D32), opens the notifications list. */
type Props = {
  /** Default `topbar.notifications` (the tab header). The Home hero passes its own. */
  testID?: string;
  /** On the blue Home hero: light glass ring, a white bell and a white count (a blue one vanished into the blue). */
  onDark?: boolean;
};

export function NotificationBell({ testID = 'topbar.notifications', onDark = false }: Props = {}) {
  const router = useRouter();
  const unread = useUnreadCount() ?? 0;
  const count = unread > 99 ? '99+' : String(unread);
  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      hitSlop={4}
      onPress={() => router.push('/notifications')}
      style={styles.button}
    >
      {/* Website NotificationsMenu.tsx:82-87: a muted bell in a 36-pt round bordered button; the 44-pt touch area is
          the pressable around it. */}
      <View testID={`${testID}.ring`} style={[styles.ring, onDark && styles.ringDark]}>
        <Icon
          testID={`${testID}.icon`}
          name={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
          tintColor={onDark ? hero.ink : colors.mutedForeground}
          size={18}
        />
        {unread > 0 ? (
          <View testID={`${testID}.badge`} style={[styles.badge, onDark && styles.badgeDark]} accessible={false}>
            <AppText
              testID={`${testID}.count`}
              variant="caption"
              weight="semibold"
              color={onDark ? 'brand' : 'brandForeground'}
              maxFontSizeMultiplier={1}
              allowFontScaling={false}
              numberOfLines={1}
              style={styles.count}
            >
              {count}
            </AppText>
          </View>
        ) : null}
      </View>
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
  // On the navy hero: the website's glass ring (dark glass fill and edge), white bell.
  ringDark: { borderColor: glass.darkBorder, backgroundColor: glass.darkFill },
  ring: {
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDark: { backgroundColor: hero.ink, borderColor: hero.ink },
  // Website "-right-0.5 -top-0.5": on the ring's corner.
  badge: {
    position: 'absolute',
    top: -spacing['1'],
    right: -spacing['1'],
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
