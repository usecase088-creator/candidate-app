// R3 #9 (client: "it does not ask the user for permission of notifications"). A one-time sheet after sign-in, on the
// tabs, that explains what notifications bring before the system prompt (Apple and Google both advise a primer: a "no"
// in the system prompt is final). Shown once per phone, whatever the answer; "Turn on" runs enablePush (the system
// prompt, then the token). The after-apply question and the Settings switch stay. Web: PushPrimer.web.tsx (nothing).
// In Jest, expo-device reports no device, so the sheet never shows unless a test fakes a phone.
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { AppText } from '@/components/ui/Text';
import { useIsSignedIn } from '@/features/auth/sessionStore';
import { afterSheetClose } from '@/features/profile/components/afterSheetClose';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { enablePush, markPushPrimerShown, shouldShowPushPrimer } from './pushService';

const BELL_SIZE = 28;
const BELL_TILE = 56;

type Props = {
  /** Wait after landing on the tabs, so Home is up first (and Maestro's "Home is visible" check passes). */
  delayMs?: number;
};

export function PushPrimer({ delayMs = 1200 }: Props) {
  const signedIn = useIsSignedIn();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void shouldShowPushPrimer().then(async (show) => {
        if (cancelled || !show) return;
        await markPushPrimerShown();
        if (!cancelled) setVisible(true);
      });
    }, delayMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      // Signed out while it was up: gone, and it does not come back at the next sign-in.
      setVisible(false);
    };
  }, [signedIn, delayMs]);

  if (!visible || !signedIn) return null;
  const close = () => setVisible(false);
  const turnOn = () => {
    close();
    // The system prompt presents once the sheet is gone.
    afterSheetClose(() => void enablePush());
  };

  return (
    <Modal
      testID="push.primer.modal"
      transparent
      animationType={reduceMotion ? 'fade' : 'slide'}
      visible
      onRequestClose={close}
      statusBarTranslucent
    >
      <Pressable
        testID="push.primer.scrim"
        style={styles.scrim}
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel="Close"
      />
      <View
        testID="push.primer"
        accessibilityViewIsModal
        onAccessibilityEscape={close}
        style={[styles.sheet, { paddingBottom: insets.bottom + spacing['4'] }]}
      >
        <View style={styles.grabber} />
        <View style={styles.bellTile} accessible={false}>
          <Icon
            name={{ ios: 'bell.badge', android: 'notifications_active', web: 'notifications_active' }}
            size={BELL_SIZE}
            tintColor={colors.brand}
          />
        </View>
        <AppText variant="title" style={styles.center}>
          Turn on notifications
        </AppText>
        <AppText color="mutedForeground" style={styles.center}>
          Get alerts when hospitals review your application, schedule interviews or send offers.
        </AppText>
        <View style={styles.actions}>
          <Button
            testID="push.primer.enable"
            label="Turn on"
            accessibilityLabel="Turn on"
            variant="primary"
            size="lg"
            haptic="light"
            onPress={turnOn}
          />
          <Button
            testID="push.primer.later"
            label="Not now"
            accessibilityLabel="Not now"
            variant="ghost"
            size="lg"
            onPress={close}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing['2'],
    paddingHorizontal: spacing['5'],
    gap: spacing['3'],
    alignItems: 'center',
    boxShadow: shadows.card,
  },
  grabber: {
    width: 36,
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.border,
    marginBottom: spacing['2'],
  },
  bellTile: {
    width: BELL_TILE,
    height: BELL_TILE,
    borderRadius: radius.full,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing['2'], marginTop: spacing['2'] },
});
