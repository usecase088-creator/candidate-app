// Client #5 (UI-ROUND3.md): the website footer (candidates/src/components/layout/Footer.tsx) at the end of Home and
// Profile: logo + name, the disclaimer, "Legal & Policies" (the same pages Settings opens, in the in-app browser),
// "Support" (mail app) and the copyright line. Website wording.
// Client 2026-12-18 ("reduce the footer height and padding"): the ~430-pt stack of rows became a ~200-pt block. The
// legal links share one wrapping row, Support sits beside its label, the copyright is one centred caption.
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
const LOGO_SIZE = 24;
/** Links are drawn 28 pt tall (13-pt text); the slop brings the target to MIN_TOUCH without adding height. */
const LINK_HEIGHT = 28;
const LINK_SLOP = { top: (MIN_TOUCH - LINK_HEIGHT) / 2, bottom: (MIN_TOUCH - LINK_HEIGHT) / 2, left: 4, right: 4 };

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

        <SectionTitle title="Legal & Policies" />
        <View testID={`${testID}.links`} style={styles.links}>
          {LEGAL.map((l) => (
            <FooterLink
              key={l.testID}
              testID={`${testID}.${l.testID}`}
              label={l.label}
              onPress={() => void WebBrowser.openBrowserAsync(l.url)}
            />
          ))}
        </View>

        <View testID={`${testID}.supportRow`} style={styles.supportRow}>
          <SectionTitle title="Support" inline />
          <FooterLink
            testID={`${testID}.support`}
            label={SUPPORT_EMAIL}
            muted
            onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
          />
        </View>
      </View>

      <View testID={`${testID}.legal`} style={styles.legalLine}>
        <AppText variant="caption" weight="regular" color="mutedForeground" align="center">
          © 2026 ApronHanger Technologies Pvt. Ltd. All rights reserved. Made for India&apos;s healthcare workforce.
        </AppText>
      </View>
    </View>
  );
}

function SectionTitle({ title, inline }: { title: string; inline?: boolean }) {
  return (
    <AppText
      variant="caption"
      weight="semibold"
      color="mutedForeground"
      accessibilityRole="header"
      accessibilityLabel={title}
      style={inline ? styles.inlineTitle : styles.sectionTitle}
    >
      {title.toUpperCase()}
    </AppText>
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
      <AppText
        variant="label"
        weight="medium"
        color={muted ? 'mutedForeground' : 'foreground'}
        style={muted ? null : styles.linkText}
      >
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  // Website: border-t, bg-surface; then a bordered copyright strip.
  footer: {
    // Round 3 review: 12 pt + the last card's 12-pt gap = the usual 24 pt (32 pt left a ~44-pt empty band).
    marginTop: spacing['3'],
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  // Client review 2026-12-12: the 16-pt screen margin, so the text lines up with the job cards above.
  main: { paddingHorizontal: spacing['4'], paddingTop: spacing['5'], paddingBottom: spacing['4'] },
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
  disclaimer: { marginTop: spacing['2'], fontSize: 12, lineHeight: 16 },
  sectionTitle: { letterSpacing: 0.66, marginTop: spacing['4'] },
  inlineTitle: { letterSpacing: 0.66 },
  // The four links on one row; they wrap onto a second row at 320 pt or large text.
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing['3'], rowGap: 0 },
  supportRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing['2'],
    marginTop: spacing['2'],
  },
  link: { minHeight: LINK_HEIGHT, justifyContent: 'center', alignSelf: 'flex-start' },
  // Website text-foreground/70.
  linkText: { opacity: 0.75 },
  legalLine: {
    paddingHorizontal: spacing['4'],
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
});
