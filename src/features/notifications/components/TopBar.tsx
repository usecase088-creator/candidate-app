import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/ui/BrandMark';
import { AppText } from '@/components/ui/Text';
import { colors, MIN_TOUCH, spacing } from '@/theme/tokens';

import { Button } from '@/components/ui/Button';
import { goToSignIn } from '@/features/auth/signInGate';
import { useIsSignedIn } from '@/features/auth/sessionStore';
import { DrawerMenuButton } from '@/features/navigation/DrawerMenuButton';

import { NotificationBell } from './NotificationBell';

/** Height of the tab bar header, the same as the native stack header's title row (client 2026-12-18: one header system). */
export const TOP_BAR_HEIGHT = 52;
/** The bell is drawn 36 pt wide inside a MIN_TOUCH pressable; pull it in so the ring sits on the 16-pt margin. */
const BELL_RING = 36;
const BELL_OVERHANG = (MIN_TOUCH - BELL_RING) / 2;

/**
 * Top bar of the four tabs (D32: one slim bar + the top inset). Home shows the crest and wordmark; the other tabs show
 * their title here, so no tab repeats a big title inside its content. On the right the notification bell, or a Sign in
 * button for a visitor who is not signed in (website Navbar).
 * Client 2026-12-18 ("fix header typography, font size and padding"): 52 pt tall, 16 pt on both sides, the title in the
 * `title` variant (20/26 semibold, tight tracking), the same as the pushed screens' native header.
 */
export function TopBar({ title }: { title?: string }) {
  const insets = useSafeAreaInsets();
  const signedIn = useIsSignedIn();
  return (
    <View testID="topbar" style={[styles.bar, { paddingTop: insets.top }]}>
      {/* Client 2026-12-21: the sidebar's hamburger, at the left on every page (AppDrawer in the root layout). */}
      <DrawerMenuButton />
      {title ? (
        <AppText testID="topbar.title" variant="title" numberOfLines={1} style={styles.brand}>
          {title}
        </AppText>
      ) : (
        // R3 #10: the website header's crest before the wordmark (after the hamburger).
        <View style={styles.brand}>
          <BrandMark testID="topbar.brand" />
        </View>
      )}
      {signedIn ? (
        <View style={styles.bell}>
          <NotificationBell />
        </View>
      ) : (
        <Button
          testID="topbar.signin"
          label="Sign in"
          accessibilityLabel="Sign in"
          variant="secondary"
          size="sm"
          fullWidth={false}
          // A hugging button sits at the top of its row by default: 5 pt above the title (edge check 2026-12-30).
          align="center"
          // Brand and button share 320 pt at font scale 2: the label grows at most 1.3 times.
          maxFontSizeMultiplier={1.3}
          onPress={() => goToSignIn()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing['4'],
    paddingRight: spacing['4'],
    minHeight: TOP_BAR_HEIGHT,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  // 12 pt of the hamburger's overhang + 2 pt = ~14 dp from the glyph to the brand, as the StackHeader's chevron.
  brand: { flex: 1, marginLeft: spacing['0.5'] },
  bell: { marginRight: -BELL_OVERHANG },
});
