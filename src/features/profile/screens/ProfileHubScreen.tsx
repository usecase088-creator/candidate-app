import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { ListGroup } from '@/components/ui/ListGroup';
import { ListRow } from '@/components/ui/ListRow';
import { PressableScale } from '@/components/ui/PressableScale';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppText } from '@/components/ui/Text';
import { useSession } from '@/features/auth/sessionStore';
import { headlineOf } from '@/features/cv/cvModel';
import { queryView } from '@/features/jobs/hooks/queryView';
import { ABOUT_URL, CODE_OF_CONDUCT_URL, PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from '@/lib/site';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { type ProfileJson } from '../builder/model';
import { useCandidateMe } from '../hooks/useCandidateMe';
import { profileStrength } from '../logic/profileChecklist';

const ICONS = {
  person: { ios: 'person.text.rectangle', android: 'badge', web: 'badge' },
  cv: { ios: 'doc.text', android: 'description', web: 'description' },
  saved: { ios: 'heart', android: 'favorite', web: 'favorite' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  about: { ios: 'info.circle', android: 'info', web: 'info' },
  conduct: { ios: 'hand.raised', android: 'handshake', web: 'handshake' },
  privacy: { ios: 'lock.shield', android: 'shield', web: 'shield' },
  terms: { ios: 'doc.text', android: 'article', web: 'article' },
  support: { ios: 'envelope', android: 'mail', web: 'mail' },
  signOut: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
} as const;
const ICON_SIZE = 24;
/** Separator inset on rows with a 24-pt leading icon: padding 16 + icon 24 + gap 12. */
const ROW_INSET = spacing['4'] + ICON_SIZE + spacing['3'];
const LOGO = require('../../../../assets/images/brand/logo.png');
const LOGO_SIZE = 32;

const lead = (name: (typeof ICONS)[keyof typeof ICONS], tint: string = colors.brand) => (
  <Icon name={name} size={ICON_SIZE} tintColor={tint} />
);

const LEGAL = [
  { id: 'about', title: 'About', url: ABOUT_URL, icon: ICONS.about },
  { id: 'conduct', title: 'Code of Conduct', url: CODE_OF_CONDUCT_URL, icon: ICONS.conduct },
  { id: 'privacy', title: 'Privacy Policy', url: PRIVACY_URL, icon: ICONS.privacy },
  { id: 'terms', title: 'Terms & Conditions', url: TERMS_URL, icon: ICONS.terms },
] as const;

/**
 * The Profile tab as a short hub (D36 items 1 and 3, client approved 2026-12-20), like Zomato and District: photo, name
 * and profile strength, then a menu. The full profile is "My profile" (MyProfileScreen, pushed). The website footer's
 * links sit at the end under "More", with the logo and the app version (they replace the page footer). The menu stays
 * while the profile loads or fails, so Settings and Sign out are always one tap away.
 */
export function ProfileHubScreen() {
  const router = useRouter();
  const signOut = useSession((s) => s.signOut);
  const query = useCandidateMe();
  const view = queryView(query);
  const me = query.data;
  const profile = (me?.profile ?? null) as ProfileJson | null;
  const name = String(profile?.name ?? me?.name ?? '');
  const headline = profile ? headlineOf(profile).replace(/ ·/g, '\u00a0·') : '';
  const percent = profile ? profileStrength(profile).percent : 0;
  const openMyProfile = () => router.push('/my-profile');
  const version = Constants.expoConfig?.version ?? '';

  return (
    <Screen testID="profile.screen" edges={[]} padded={false}>
      <ScrollView testID="profile.scroll" contentContainerStyle={styles.content}>
        {view === 'loading' && (
          <View testID="profile.hub.loading" style={styles.card} accessible accessibilityLabel="Loading">
            <View style={styles.headerRow}>
              <Skeleton width={72} height={72} radius={radius.full} />
              <View style={styles.flex}>
                <Skeleton width="70%" height={20} />
                <Skeleton width="50%" height={13} />
              </View>
            </View>
          </View>
        )}
        {(view === 'error' || view === 'offline') && (
          <View style={styles.inset}>
            <ErrorState
              testID="profile.hub.error"
              message={view === 'offline' ? "You're offline." : 'We could not load your profile.'}
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          </View>
        )}
        {view === 'ready' && me && (
          <View testID="profile.hub.header" style={styles.card}>
            <PressableScale
              testID="profile.hub.top"
              accessibilityRole="button"
              accessibilityLabel={`${name}, view profile`}
              onPress={openMyProfile}
              style={styles.headerRow}
            >
              <Avatar testID="profile.hub.avatar" name={name} uri={me.avatarUrl} size={72} />
              <View style={styles.flex}>
                <AppText testID="profile.hub.name" variant="title" numberOfLines={2}>
                  {name}
                </AppText>
                {headline ? (
                  <AppText testID="profile.hub.headline" variant="secondary" color="mutedForeground">
                    {headline}
                  </AppText>
                ) : null}
              </View>
            </PressableScale>
            <PressableScale
              testID="profile.hub.strength"
              accessibilityRole="button"
              accessibilityLabel={
                profile ? `Profile strength ${percent}%` : "Your CV hasn't been built yet. Build my CV"
              }
              onPress={() => (profile && percent >= 100 ? openMyProfile() : router.push('/profile-builder'))}
              style={styles.strength}
            >
              <View style={styles.strengthLine}>
                <AppText variant="rowTitle" style={styles.flex}>
                  {!profile ? 'Build my CV' : percent >= 100 ? 'Profile complete' : 'Profile strength'}
                </AppText>
                {profile ? (
                  <AppText testID="profile.hub.strength.percent" variant="rowTitle" color="brand" tabular>
                    {`${percent}%`}
                  </AppText>
                ) : null}
              </View>
              <View style={styles.bar} accessible={false}>
                <View
                  testID="profile.hub.strength.fill"
                  style={[styles.barFill, { width: `${profile ? percent : 0}%` }]}
                />
              </View>
            </PressableScale>
          </View>
        )}

        <ListGroup testID="profile.group.profile" header="Profile & CV" separatorInset={ROW_INSET}>
          <ListRow
            testID="profile.view"
            title="View / edit profile"
            leading={lead(ICONS.person)}
            onPress={openMyProfile}
          />
          <ListRow
            testID="profile.cv"
            title="My CV"
            leading={lead(ICONS.cv)}
            onPress={() => router.push('/cv-preview')}
          />
          <ListRow
            testID="profile.saved"
            title="Saved jobs"
            leading={lead(ICONS.saved)}
            onPress={() => router.push('/saved-jobs')}
          />
        </ListGroup>
        <ListGroup testID="profile.group.account" header="Account" separatorInset={ROW_INSET}>
          <ListRow
            testID="profile.settings"
            title="Settings"
            leading={lead(ICONS.settings)}
            onPress={() => router.push('/settings')}
          />
        </ListGroup>
        {/* D36 item 1: the website footer's links, at the end of Profile (like Zomato and District). */}
        <ListGroup testID="profile.group.more" header="More" separatorInset={ROW_INSET}>
          {LEGAL.map((l) => (
            <ListRow
              key={l.id}
              testID={`profile.more.${l.id}`}
              title={l.title}
              leading={lead(l.icon)}
              onPress={() => void WebBrowser.openBrowserAsync(l.url)}
            />
          ))}
          <ListRow
            testID="profile.more.support"
            title="Support"
            subtitle={SUPPORT_EMAIL}
            leading={lead(ICONS.support)}
            onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
          />
        </ListGroup>
        <ListGroup testID="profile.group.signout" separatorInset={ROW_INSET}>
          <ListRow
            testID="profile.signout"
            title="Sign out"
            leading={lead(ICONS.signOut, colors.mutedForeground)}
            trailing="none"
            onPress={() => void signOut('user')}
          />
        </ListGroup>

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
          <AppText variant="caption" weight="regular" color="mutedForeground" align="center">
            © 2026 ApronHanger Technologies Pvt. Ltd.
          </AppText>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingTop: spacing['4'], paddingBottom: spacing['6'] },
  flex: { flex: 1, gap: spacing['1'] },
  inset: { paddingHorizontal: spacing['4'] },
  card: {
    marginHorizontal: spacing['4'],
    padding: spacing['4'],
    gap: spacing['4'],
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    boxShadow: shadows.card,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing['4'] },
  strength: { gap: spacing['2'], minHeight: 44, justifyContent: 'center' },
  strengthLine: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  bar: { height: 6, borderRadius: radius.full, backgroundColor: colors.fill, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.brand },
  about: { alignItems: 'center', gap: spacing['1'], marginTop: spacing['6'], paddingHorizontal: spacing['4'] },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE, marginBottom: spacing['1'] },
});
