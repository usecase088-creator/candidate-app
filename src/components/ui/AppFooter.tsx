// Client #5 (UI-ROUND3.md): the website footer (candidates/src/components/layout/Footer.tsx) at the end of Home and
// Profile: logo + name, the disclaimer, "Legal & Policies" (the same pages Settings opens, in the in-app browser),
// "Support" (mail app) and the copyright lines. Website wording.
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Linking, StyleSheet, View } from 'react-native';

import { ABOUT_URL, CODE_OF_CONDUCT_URL, PRIVACY_URL, TERMS_URL } from '@/lib/site';
import { colors, MIN_TOUCH, radius, shadows, spacing } from '@/theme/tokens';

import { PressableScale } from './PressableScale';
import { AppText } from './Text';

/** The website footer's address (mailto). */
export const SUPPORT_EMAIL = 'support@apronhanger.work';

const LOGO = require('../../../assets/images/brand/logo.png');
const LOGO_SIZE = 28;
/** Links are drawn 32 pt tall (website: 12-pt text with 8-pt gaps); the slop brings the target to MIN_TOUCH. */
const LINK_HEIGHT = 32;
const LINK_SLOP = { top: (MIN_TOUCH - LINK_HEIGHT) / 2, bottom: (MIN_TOUCH - LINK_HEIGHT) / 2 };

const LEGAL = [
  { testID: 'about', label: 'About', url: ABOUT_URL },
  { testID: 'conduct', label: 'Code of Conduct', url: CODE_OF_CONDUCT_URL },
  { testID: 'privacy', label: 'Privacy Policy', url: PRIVACY_URL },
  { testID: 'terms', label: 'Terms & Conditions', url: TERMS_URL },
] as const;

export function AppFooter({ testID }: { testID: string }) {
  return (
    <View testID={testID} style={styles.footer}>
      <View testID={`${testID}.main`} style={styles.main}>
        <View style={styles.brand}>
          <View style={styles.logoBox}>
            <Image
              testID={`${testID}.logo`}
              source={LOGO}
              contentFit="contain"
              accessibilityLabel="ApronHanger Logo"
              style={styles.logo}
            />
          </View>
          <AppText variant="rowTitle">ApronHanger</AppText>
        </View>
        <AppText variant="secondary" color="mutedForeground" style={styles.disclaimer}>
          ApronHanger acts as a professional networking and hiring facilitation platform and is not responsible for
          employment decisions.
        </AppText>

        <Section title="Legal & Policies">
          {LEGAL.map((l) => (
            <FooterLink
              key={l.testID}
              testID={`${testID}.${l.testID}`}
              label={l.label}
              onPress={() => void WebBrowser.openBrowserAsync(l.url)}
            />
          ))}
        </Section>
        <Section title="Support">
          <FooterLink
            testID={`${testID}.support`}
            label={SUPPORT_EMAIL}
            muted
            onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
          />
        </Section>
      </View>

      <View testID={`${testID}.legal`} style={styles.legalLine}>
        <AppText variant="caption" weight="regular" color="mutedForeground" align="center">
          © 2026 ApronHanger Technologies Pvt. Ltd. All rights reserved.
        </AppText>
        <AppText variant="caption" weight="regular" color="mutedForeground" align="center">
          Made for India&apos;s healthcare workforce.
        </AppText>
      </View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText
        variant="caption"
        weight="semibold"
        color="mutedForeground"
        accessibilityRole="header"
        accessibilityLabel={title}
        style={styles.sectionTitle}
      >
        {title.toUpperCase()}
      </AppText>
      {children}
    </View>
  );
}

function FooterLink({
  testID,
  label,
  muted,
  onPress,
}: {
  testID: string;
  label: string;
  muted?: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="link"
      accessibilityLabel={label}
      pressScale={1}
      hitSlop={LINK_SLOP}
      onPress={onPress}
      style={styles.link}
    >
      <AppText variant="secondary" color={muted ? 'mutedForeground' : 'foreground'} style={muted ? null : styles.linkText}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  // Website: border-t, bg-surface, px-6 py-10; then a bordered copyright strip.
  footer: {
    // Round 3 review: 12 pt + the last card's 12-pt gap = the usual 24 pt (32 pt left a ~44-pt empty band).
    marginTop: spacing['3'],
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  // Client review 2026-12-12: the 16-pt screen margin, so the text lines up with the job cards above.
  main: { paddingHorizontal: spacing['4'], paddingTop: spacing['8'], paddingBottom: spacing['6'] },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  logoBox: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    boxShadow: shadows.soft,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  disclaimer: { marginTop: spacing['3'], lineHeight: 19 },
  section: { marginTop: spacing['6'] },
  sectionTitle: { letterSpacing: 0.66, marginBottom: spacing['1'] },
  link: { minHeight: LINK_HEIGHT, justifyContent: 'center', alignSelf: 'flex-start' },
  // Website text-foreground/70.
  linkText: { opacity: 0.75 },
  legalLine: {
    gap: spacing['2'],
    paddingHorizontal: spacing['4'],
    paddingVertical: spacing['4'],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
});
