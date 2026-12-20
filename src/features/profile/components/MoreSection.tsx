// The website footer's links (D36 item 1), shared by the Profile hub and the guest Profile tab (review of 6b83470, UX 10:
// a guest must reach the privacy policy and terms). A link that cannot be opened says so (bug 10).
import Constants from 'expo-constants';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Linking, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { ListGroup } from '@/components/ui/ListGroup';
import { ListRow } from '@/components/ui/ListRow';
import { AppText } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { ABOUT_URL, CODE_OF_CONDUCT_URL, PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from '@/lib/site';
import { colors, spacing } from '@/theme/tokens';

const ICONS = {
  about: { ios: 'info.circle', android: 'info', web: 'info' },
  conduct: { ios: 'hand.raised', android: 'handshake', web: 'handshake' },
  privacy: { ios: 'lock.shield', android: 'shield', web: 'shield' },
  terms: { ios: 'doc.text', android: 'article', web: 'article' },
  support: { ios: 'envelope', android: 'mail', web: 'mail' },
} as const;
const ICON_SIZE = 24;
/** Separator inset on rows with a 24-pt leading icon: padding 16 + icon 24 + gap 12. */
export const ROW_INSET = spacing['4'] + ICON_SIZE + spacing['3'];
const LOGO = require('../../../../assets/images/brand/logo.png');
const LOGO_SIZE = 32;

const LEGAL = [
  { id: 'about', title: 'About', url: ABOUT_URL, icon: ICONS.about },
  { id: 'conduct', title: 'Code of Conduct', url: CODE_OF_CONDUCT_URL, icon: ICONS.conduct },
  { id: 'privacy', title: 'Privacy Policy', url: PRIVACY_URL, icon: ICONS.privacy },
  { id: 'terms', title: 'Terms & Conditions', url: TERMS_URL, icon: ICONS.terms },
] as const;

const PAGE_FAILED = 'Could not open the page. Please try again.';
const MAIL_FAILED = `No mail app found. Write to ${SUPPORT_EMAIL}`;

/** "More": About, Code of Conduct, Privacy Policy, Terms & Conditions (in-app browser) and Support (mail app). */
export function MoreLinks() {
  const toast = useToast();
  const lead = (name: (typeof ICONS)[keyof typeof ICONS]) => (
    <Icon name={name} size={ICON_SIZE} tintColor={colors.brand} />
  );
  return (
    <ListGroup testID="profile.group.more" header="More" separatorInset={ROW_INSET}>
      {LEGAL.map((l) => (
        <ListRow
          key={l.id}
          testID={`profile.more.${l.id}`}
          title={l.title}
          leading={lead(l.icon)}
          onPress={() => {
            WebBrowser.openBrowserAsync(l.url).catch(() => toast.show(PAGE_FAILED, { variant: 'error' }));
          }}
        />
      ))}
      <ListRow
        testID="profile.more.support"
        title="Support"
        subtitle={SUPPORT_EMAIL}
        leading={lead(ICONS.support)}
        onPress={() => {
          Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => toast.show(MAIL_FAILED, { variant: 'error' }));
        }}
      />
    </ListGroup>
  );
}

/** The logo, the app name and version, and the copyright with the current year. */
export function AboutFooter() {
  const version = Constants.expoConfig?.version ?? '';
  return (
    <View testID="profile.about" style={styles.about}>
      <Image
        testID="profile.about.logo"
        source={LOGO}
        contentFit="contain"
        accessibilityLabel="ApronHanger Logo"
        style={styles.logo}
      />
      <AppText testID="profile.version" variant="secondary" color="mutedForeground" align="center" tabular>
        {`ApronHanger · Version ${version}`}
      </AppText>
      <AppText testID="profile.copyright" variant="caption" weight="regular" color="mutedForeground" align="center">
        {`© ${new Date().getFullYear()} ApronHanger Technologies Pvt. Ltd.`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  about: { alignItems: 'center', gap: spacing['1'], marginTop: spacing['6'], paddingHorizontal: spacing['4'] },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE, marginBottom: spacing['1'] },
});
