import { useMemo } from 'react';
import { type LayoutChangeEvent, PanResponder, StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import type { AppNotification } from '@/api/schemas/notifications';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { haptic } from '@/lib/haptics';
import { type ColorToken, colors, radius, shadows, spacing } from '@/theme/tokens';

import { NOTIFICATION_ICONS, type NotificationKind, notificationKind } from '../notificationKind';
import { isHorizontalDrag, shouldCommit, tiltFor } from '../logic/swipeTilt';
import { relativeTime } from '../relativeTime';

const CHECK = { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } as const;
/** Springs: the lean follows the finger's speed; the return overshoots a little. */
const LEAN = { damping: 20, stiffness: 220, mass: 1 };
const RETURN = { damping: 12, stiffness: 180, mass: 1 };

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
export function NotificationRow({
  item,
  onPress,
  onSwipeRead,
}: {
  item: AppNotification;
  onPress: () => void;
  /** A long or fast sideways swipe (velocity tilt): marks it read. The card stays on the list. */
  onSwipeRead?: () => void;
}) {
  const testID = `notifications.item.${item.id}`;
  const kind = notificationKind(item);
  const tone = KIND_TONES[kind];
  const swipe = useSwipeTilt(onSwipeRead);
  return (
    <View testID={`${testID}.swipe`} style={styles.slot} onLayout={swipe.onLayout} {...swipe.handlers}>
      <Animated.View pointerEvents="none" style={[styles.underlay, swipe.underlayStyle]}>
        <View style={styles.underlaySide}>
          <Icon name={CHECK} size={18} tintColor={colors.brandText} />
          <AppText variant="label" color="brandText">
            {item.read ? 'Read' : 'Mark as read'}
          </AppText>
        </View>
        <View style={styles.underlaySide}>
          <AppText variant="label" color="brandText">
            {item.read ? 'Read' : 'Mark as read'}
          </AppText>
          <Icon name={CHECK} size={18} tintColor={colors.brandText} />
        </View>
      </Animated.View>
      <Animated.View style={swipe.cardStyle}>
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
            <AppText
              testID={`${testID}.message`}
              variant="secondary"
              color="mutedForeground"
              numberOfLines={2}
            >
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
      </Animated.View>
    </View>
  );
}

/**
 * Velocity tilt (client list 2026-12-18): the card follows a sideways drag and leans with the finger's speed, then
 * springs back. A long or fast swipe commits. The list keeps scrolling: only a clearly sideways move takes the touch.
 * JS-side PanResponder, no gesture library: the app has no gesture root and this is one row at a time.
 */
function useSwipeTilt(onCommit: (() => void) | undefined) {
  const reduceMotion = useReducedMotion();
  const tx = useSharedValue(0);
  const tilt = useSharedValue(0);
  const width = useSharedValue(360);

  // Rebuilt only when the callback changes (the React Compiler keeps the caller's closure stable between renders).
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) => isHorizontalDrag(g.dx, g.dy),
        onMoveShouldSetPanResponder: (_e, g) => isHorizontalDrag(g.dx, g.dy),
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_e, g) => {
          tx.set(g.dx);
          tilt.set(withSpring(tiltFor(g.vx), LEAN));
        },
        onPanResponderRelease: (_e, g) => {
          if (shouldCommit(g.dx, g.vx, width.get() || 360)) {
            haptic('light');
            onCommit?.();
          }
          tx.set(withSpring(0, RETURN));
          tilt.set(withSpring(0, RETURN));
        },
        onPanResponderTerminate: () => {
          tx.set(withSpring(0, RETURN));
          tilt.set(withSpring(0, RETURN));
        },
      }),
    [onCommit, tilt, tx, width],
  );

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.get() }, { rotateZ: `${reduceMotion ? 0 : tilt.get()}deg` }],
  }));
  const underlayStyle = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(tx.get()), [0, 80], [0, 1], 'clamp'),
    // The label on the side the card uncovers.
    flexDirection: tx.get() < 0 ? 'row-reverse' : 'row',
  }));
  const onLayout = (e: LayoutChangeEvent) => {
    width.set(e.nativeEvent.layout.width);
  };

  return { handlers: responder.panHandlers, cardStyle, underlayStyle, onLayout };
}

const styles = StyleSheet.create({
  // The swipe slot carries the card's outer spacing so the underlay sits exactly behind the card.
  slot: { marginHorizontal: spacing['4'], marginBottom: spacing['3'] },
  underlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.card,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    paddingHorizontal: spacing['4'],
  },
  underlaySide: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  // D33: one website card per notification (white, radius 16, faint edge, card shadow), 12 apart.
  row: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing['3'],
    paddingHorizontal: spacing['4'],
    paddingVertical: spacing['3'],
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
