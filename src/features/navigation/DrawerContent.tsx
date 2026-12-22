// What is inside the app drawer (client 2026-12-21, Naukri app reference): who you are, then Jobs, My activity and
// Account, then the version. Wording follows the website TopNav / Footer and the Profile hub where a row exists there.
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { type ReactNode, useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ListRow } from '@/components/ui/ListRow';
import { PressableScale } from '@/components/ui/PressableScale';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Separator } from '@/components/ui/Separator';
import { AppText } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { useIsSignedIn, useSession } from '@/features/auth/sessionStore';
import { goToSignIn, goToSignUp } from '@/features/auth/signInGate';
import { headlineOf } from '@/features/cv/cvModel';
import { useUnreadCount } from '@/features/notifications/hooks/useNotifications';
import { type ProfileJson } from '@/features/profile/builder/model';
import { useCandidateMe } from '@/features/profile/hooks/useCandidateMe';
import { profileStrength } from '@/features/profile/logic/profileChecklist';
import { ABOUT_URL, CODE_OF_CONDUCT_URL, PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from '@/lib/site';
import { colors, radius, spacing } from '@/theme/tokens';

import { DRAWER_ROUTES, type DrawerRouteKey } from './drawerRoutes';
import { useDrawerStore } from './drawerStore';

const ICONS = {
  home: { ios: 'house', android: 'home', web: 'home' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  saved: { ios: 'heart', android: 'favorite', web: 'favorite' },
  gov: { ios: 'building.columns', android: 'account_balance', web: 'account_balance' },
  intl: { ios: 'globe', android: 'public', web: 'public' },
  myjobs: { ios: 'briefcase', android: 'work', web: 'work' },
  interviews: { ios: 'calendar', android: 'event', web: 'event' },
  notifications: { ios: 'bell', android: 'notifications', web: 'notifications' },
  cv: { ios: 'doc.text', android: 'description', web: 'description' },
  profile: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  support: { ios: 'envelope', android: 'mail', web: 'mail' },
  about: { ios: 'info.circle', android: 'info', web: 'info' },
  conduct: { ios: 'hand.raised', android: 'handshake', web: 'handshake' },
  privacy: { ios: 'lock.shield', android: 'shield', web: 'shield' },
  terms: { ios: 'doc.text', android: 'article', web: 'article' },
  signout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
} as const;
type IconKey = keyof typeof ICONS;
const ICON_SIZE = 24;
/** Separator inset on rows with a 24-pt leading icon: padding 16 + icon 24 + gap 12 (MoreSection.ROW_INSET). */
const ROW_INSET = spacing['4'] + ICON_SIZE + spacing['3'];

/** Website Footer.tsx "Legal & Policies" (the Profile hub's "More" group uses the same four). */
const LEGAL = [
  { id: 'about', title: 'About', url: ABOUT_URL },
  { id: 'conduct', title: 'Code of Conduct', url: CODE_OF_CONDUCT_URL },
  { id: 'privacy', title: 'Privacy Policy', url: PRIVACY_URL },
  { id: 'terms', title: 'Terms & Conditions', url: TERMS_URL },
] as const satisfies readonly { id: IconKey; title: string; url: string }[];

const PAGE_FAILED = 'Could not open the page. Please try again.';
const MAIL_FAILED = `No mail app found. Write to ${SUPPORT_EMAIL}`;

/** Row stagger (client: "add some animations"): 6 ms apart, 160 ms each, 8 pt from the left, once per app session. */
const STAGGER = { gap: 6, duration: 160, shift: 8 } as const;
let staggeredThisSession = false;

/** One row of the drawer, sliding in on the first open of the session (Reduce Motion: in place). */
function Row({ index, animate, children }: { index: number; animate: boolean; children: ReactNode }) {
  const progress = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (animate) progress.set(withDelay(index * STAGGER.gap, withTiming(1, { duration: STAGGER.duration })));
    return () => cancelAnimation(progress);
  }, [animate, index, progress]);
  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateX: STAGGER.shift * (1 - progress.get()) }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const lead = (name: IconKey, tint: string = colors.brand) => (
  <Icon name={ICONS[name]} size={ICON_SIZE} tintColor={tint} />
);

function Badge({ testID, count }: { testID: string; count: number }) {
  return (
    <View testID={testID} style={styles.badge} accessible={false}>
      <AppText
        testID={`${testID}.count`}
        variant="caption"
        weight="semibold"
        color="brandForeground"
        maxFontSizeMultiplier={1}
        numberOfLines={1}
      >
        {count > 99 ? '99+' : String(count)}
      </AppText>
    </View>
  );
}

type Item = {
  id: string;
  title: string;
  icon: IconKey;
  onPress: () => void;
  badge?: number;
  muted?: boolean;
};

function Section({
  id,
  header,
  items,
  startIndex,
  animate,
}: {
  id: string;
  header?: string;
  items: Item[];
  startIndex: number;
  animate: boolean;
}) {
  return (
    <View testID={`drawer.section.${id}`} style={styles.section}>
      {header ? <SectionHeader testID={`drawer.section.${id}.header`} title={header} compact /> : null}
      {items.map((item, i) => (
        <Row key={item.id} index={startIndex + i} animate={animate}>
          {i > 0 ? <Separator inset={ROW_INSET} /> : null}
          <ListRow
            testID={`drawer.${item.id}`}
            title={item.title}
            leading={lead(item.icon, item.muted ? colors.mutedForeground : colors.brand)}
            trailing={
              item.badge && item.badge > 0 ? (
                <Badge testID={`drawer.${item.id}.badge`} count={item.badge} />
              ) : (
                'none'
              )
            }
            accessibilityLabel={
              item.badge && item.badge > 0 ? `${item.title}, ${item.badge} unread` : item.title
            }
            onPress={item.onPress}
          />
        </Row>
      ))}
    </View>
  );
}

/** Signed in: photo, name, headline and the profile strength bar; tapping opens the Profile tab. */
function SignedInHeader({ onGo }: { onGo: (go: () => void) => void }) {
  const sessionUser = useSession((s) => s.user);
  const me = useCandidateMe().data;
  const profile = (me?.profile ?? null) as ProfileJson | null;
  const name = String(profile?.name ?? me?.name ?? sessionUser?.name ?? '');
  const headline = profile ? headlineOf(profile) : '';
  const percent = profile ? profileStrength(profile).percent : 0;
  return (
    <PressableScale
      testID="drawer.header"
      accessibilityRole="button"
      accessibilityLabel={`${name}, view profile`}
      onPress={() => onGo(DRAWER_ROUTES.profile)}
      style={styles.header}
    >
      <View style={styles.headerRow}>
        <Avatar testID="drawer.header.avatar" name={name} uri={me?.avatarUrl} size={56} />
        <View style={styles.headerText}>
          <AppText testID="drawer.header.name" variant="rowTitle" numberOfLines={2}>
            {name}
          </AppText>
          {headline ? (
            <AppText
              testID="drawer.header.headline"
              variant="secondary"
              color="mutedForeground"
              numberOfLines={2}
            >
              {headline}
            </AppText>
          ) : null}
        </View>
      </View>
      {profile ? (
        <View style={styles.strength}>
          <View style={styles.strengthLine}>
            <AppText variant="caption" color="mutedForeground" style={styles.flex}>
              {percent >= 100 ? 'Profile complete' : 'Profile strength'}
            </AppText>
            <AppText testID="drawer.header.strength.percent" variant="caption" color="brandText" tabular>
              {`${percent}%`}
            </AppText>
          </View>
          <View style={styles.bar} accessible={false}>
            <View testID="drawer.header.strength.fill" style={[styles.barFill, { width: `${percent}%` }]} />
          </View>
        </View>
      ) : null}
    </PressableScale>
  );
}

/** A visitor: the website Navbar's "Sign in" and "Create Account" (sentence case, like the app's sign-up screen). */
function VisitorHeader({ onGo }: { onGo: (go: () => void) => void }) {
  return (
    <View testID="drawer.visitor" style={styles.header}>
      <AppText variant="rowTitle">Welcome to ApronHanger</AppText>
      <AppText variant="secondary" color="mutedForeground">
        Sign in to apply, save jobs and track your applications.
      </AppText>
      <View style={styles.visitorButtons}>
        <Button
          testID="drawer.signin"
          label="Sign in"
          accessibilityLabel="Sign in"
          variant="primary"
          size="sm"
          onPress={() => onGo(() => goToSignIn())}
        />
        <Button
          testID="drawer.signup"
          label="Create account"
          accessibilityLabel="Create account"
          variant="secondary"
          size="sm"
          onPress={() => onGo(() => goToSignUp())}
        />
      </View>
    </View>
  );
}

function SignedInSections({
  onGo,
  animate,
  startIndex,
}: {
  onGo: (go: () => void) => void;
  animate: boolean;
  startIndex: number;
}) {
  const unread = useUnreadCount() ?? 0;
  const signOut = useSession((s) => s.signOut);
  const toast = useToast();
  const go = (key: DrawerRouteKey) => () => onGo(DRAWER_ROUTES[key]);
  const activity: Item[] = [
    { id: 'myjobs', title: 'My jobs', icon: 'myjobs', onPress: go('myjobs') },
    { id: 'interviews', title: 'Interviews & offers', icon: 'interviews', onPress: go('interviews') },
    {
      id: 'notifications',
      title: 'Notifications',
      icon: 'notifications',
      onPress: go('notifications'),
      badge: unread,
    },
    { id: 'cv', title: 'My CV', icon: 'cv', onPress: go('cv') },
  ];
  const account: Item[] = [
    { id: 'profile', title: 'Profile', icon: 'profile', onPress: go('profile') },
    { id: 'settings', title: 'Settings', icon: 'settings', onPress: go('settings') },
    ...legalItems(onGo, toast.show),
    // Same as the Profile hub's row: no confirm step there either (review of 6b83470, UX 8).
    {
      id: 'signout',
      title: 'Sign out',
      icon: 'signout',
      muted: true,
      onPress: () => onGo(() => void signOut('user')),
    },
  ];
  return (
    <>
      <Section
        id="activity"
        header="My activity"
        items={activity}
        startIndex={startIndex}
        animate={animate}
      />
      <Section
        id="account"
        header="Account"
        items={account}
        startIndex={startIndex + activity.length}
        animate={animate}
      />
    </>
  );
}

function legalItems(onGo: (go: () => void) => void, show: ReturnType<typeof useToast>['show']): Item[] {
  return [
    {
      id: 'support',
      title: 'Support',
      icon: 'support',
      onPress: () =>
        onGo(() => {
          Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => show(MAIL_FAILED, { variant: 'error' }));
        }),
    },
    ...LEGAL.map<Item>((l) => ({
      id: l.id,
      title: l.title,
      icon: l.id,
      onPress: () =>
        onGo(() => {
          WebBrowser.openBrowserAsync(l.url).catch(() => show(PAGE_FAILED, { variant: 'error' }));
        }),
    })),
  ];
}

function VisitorSections({
  onGo,
  animate,
  startIndex,
}: {
  onGo: (go: () => void) => void;
  animate: boolean;
  startIndex: number;
}) {
  const toast = useToast();
  return (
    <Section
      id="about"
      header="About"
      items={legalItems(onGo, toast.show)}
      startIndex={startIndex}
      animate={animate}
    />
  );
}

/**
 * The drawer's content. Rows close the drawer first and then go, so the screen change is seen, not hidden behind the
 * panel. Rendered only once the drawer has been opened (AppDrawer), so no screen pays for it before that.
 */
export function DrawerContent() {
  const insets = useSafeAreaInsets();
  const signedIn = useIsSignedIn();
  const closeDrawer = useDrawerStore((s) => s.closeDrawer);
  const reduceMotion = useReducedMotion();
  // Decided once per mount: the first content mount of the session staggers its rows in.
  const [animate] = useStaggerOnce(reduceMotion);
  const onGo = (go: () => void) => {
    closeDrawer();
    go();
  };
  const go = (key: DrawerRouteKey) => () => onGo(DRAWER_ROUTES[key]);
  const jobs: Item[] = [
    { id: 'home', title: 'Home', icon: 'home', onPress: go('home') },
    { id: 'search', title: 'Search jobs', icon: 'search', onPress: go('search') },
    { id: 'saved', title: 'Saved jobs', icon: 'saved', onPress: go('saved') },
    { id: 'gov', title: 'Government jobs', icon: 'gov', onPress: go('gov') },
    { id: 'intl', title: 'International jobs', icon: 'intl', onPress: go('intl') },
  ];
  const version = Constants.expoConfig?.version ?? '';
  return (
    <View testID="drawer.panel" style={[styles.panel, { paddingTop: insets.top }]}>
      <ScrollView
        testID="drawer.scroll"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing['4'] }]}
        showsVerticalScrollIndicator={false}
      >
        {signedIn ? <SignedInHeader onGo={onGo} /> : <VisitorHeader onGo={onGo} />}
        <Separator />
        <Section id="jobs" header="Jobs" items={jobs} startIndex={0} animate={animate} />
        {signedIn ? (
          <SignedInSections onGo={onGo} animate={animate} startIndex={jobs.length} />
        ) : (
          <VisitorSections onGo={onGo} animate={animate} startIndex={jobs.length} />
        )}
        <AppText
          testID="drawer.version"
          variant="caption"
          weight="regular"
          color="mutedForeground"
          align="center"
          tabular
          style={styles.version}
        >
          {`ApronHanger · Version ${version}`}
        </AppText>
      </ScrollView>
    </View>
  );
}

/** True on the first mount of the session (and never with Reduce Motion); stays what it was for this mount. */
function useStaggerOnce(reduceMotion: boolean): [boolean] {
  // useState's lazy initialiser runs once per mount.
  const [animate] = useState(() => {
    const first = !staggeredThisSession;
    staggeredThisSession = true;
    return first && !reduceMotion;
  });
  return [animate];
}

/** Jest only: the next DrawerContent mount staggers again. */
export function resetDrawerStaggerForTests() {
  staggeredThisSession = false;
}

const styles = StyleSheet.create({
  panel: { flex: 1, backgroundColor: colors.surface },
  content: { flexGrow: 1 },
  header: { padding: spacing['4'], gap: spacing['3'] },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing['3'] },
  headerText: { flex: 1, gap: spacing['0.5'] },
  flex: { flex: 1 },
  strength: { gap: spacing['1'] },
  strengthLine: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  bar: { height: 4, borderRadius: radius.full, backgroundColor: colors.fill, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.brand },
  visitorButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'], marginTop: spacing['1'] },
  section: { paddingTop: spacing['1'] },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: spacing['1'],
    borderRadius: radius.full,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  version: { marginTop: spacing['6'], paddingHorizontal: spacing['4'] },
});
