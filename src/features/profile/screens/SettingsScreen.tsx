import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { ListGroup } from '@/components/ui/ListGroup';
import { ListRow } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { PushSettings } from '@/features/push/PushSettings';
import { useSession } from '@/features/auth/sessionStore';
import { ABOUT_URL, CODE_OF_CONDUCT_URL, PRIVACY_URL, TERMS_URL } from '@/lib/site';
import { colors, spacing } from '@/theme/tokens';

// Client review D35 (s60): one outline icon family; the legal rows end in the list chevron.
const ICONS = {
  about: { ios: 'info.circle', android: 'info', web: 'info' },
  conduct: { ios: 'hand.raised', android: 'handshake', web: 'handshake' },
  privacy: { ios: 'lock.shield', android: 'shield', web: 'shield' },
  terms: { ios: 'doc.text', android: 'article', web: 'article' },
  signOut: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  delete: { ios: 'trash', android: 'delete', web: 'delete' },
} as const;
const ICON_SIZE = 24;
const ROW_INSET = spacing['4'] + ICON_SIZE + spacing['3'];

/** D32 R2 (issue 19): every leading icon in brand blue; only the destructive row is red. */
const lead = (testID: string, name: (typeof ICONS)[keyof typeof ICONS], tint: string = colors.brand) => (
  <Icon testID={`${testID}.icon`} name={name} size={ICON_SIZE} tintColor={tint} />
);

/**
 * Settings (D32): grouped lists. Notifications (push), Legal & Policies (the website footer's About, Code of Conduct,
 * Privacy Policy and Terms & Conditions, opened in the in-app browser) and Account (Sign out, then Delete account as the last, red-text row with its note as the footer).
 */
export function SettingsScreen() {
  const router = useRouter();
  const signOut = useSession((s) => s.signOut);
  return (
    <Screen testID="settings.screen" scroll padded={false}>
      <PushSettings />
      <ListGroup testID="settings.group.about" header="Legal & Policies" separatorInset={ROW_INSET}>
        <ListRow
          testID="settings.aboutPdf"
          title="About"
          leading={lead('settings.aboutPdf', ICONS.about)}
          onPress={() => void WebBrowser.openBrowserAsync(ABOUT_URL)}
        />
        <ListRow
          testID="settings.conduct"
          title="Code of Conduct"
          leading={lead('settings.conduct', ICONS.conduct)}
          onPress={() => void WebBrowser.openBrowserAsync(CODE_OF_CONDUCT_URL)}
        />
        <ListRow
          testID="settings.privacy"
          title="Privacy Policy"
          leading={lead('settings.privacy', ICONS.privacy)}
          onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)}
        />
        <ListRow
          testID="settings.terms"
          title="Terms & Conditions"
          leading={lead('settings.terms', ICONS.terms)}
          onPress={() => void WebBrowser.openBrowserAsync(TERMS_URL)}
        />
      </ListGroup>
      <ListGroup
        testID="settings.group.account"
        header="Account"
        separatorInset={ROW_INSET}
        footer="Deletes your profile, CV, photo, documents and saved jobs. Your applications stay with the hospitals."
      >
        <ListRow
          testID="settings.signout"
          title="Sign out"
          leading={lead('settings.signout', ICONS.signOut)}
          trailing="none"
          onPress={() => void signOut('user')}
        />
        <ListRow
          testID="settings.delete"
          title="Delete account"
          destructive
          leading={lead('settings.delete', ICONS.delete, colors.errorText)}
          trailing="none"
          onPress={() => router.push('/delete-account')}
        />
      </ListGroup>
      <AppText
        testID="settings.version"
        variant="caption"
        color="mutedForeground"
        align="center"
        style={styles.version}
      >
        {`Version ${Constants.expoConfig?.version ?? ''}`}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  version: { marginTop: spacing['8'], marginBottom: spacing['6'] },
});
