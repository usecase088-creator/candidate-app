import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { type SymbolViewProps } from 'expo-symbols';
import { type LayoutChangeEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import { AppFooter } from '@/components/ui/AppFooter';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { ListGroup } from '@/components/ui/ListGroup';
import { ListRow } from '@/components/ui/ListRow';
import { Pill } from '@/components/ui/Pill';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppText } from '@/components/ui/Text';
import { queryView } from '@/features/jobs/hooks/queryView';
import { useSession } from '@/features/auth/sessionStore';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { type ProfileJson } from '../builder/model';
import { AvatarSection } from '../components/AvatarSection';
import { ProfileCover } from '../components/ProfileCover';
import { ProfileSections, ProfileStats } from '../components/ProfileSections';
import { StrengthCard } from '../components/StrengthCard';
import { profileChecklist } from '../logic/profileChecklist';
import { profileView, SECTION_STEP, type SectionKey } from '../logic/profileView';
import { useCandidateMe } from '../hooks/useCandidateMe';

const ICONS = {
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  cv: { ios: 'doc.text', android: 'description', web: 'description' },
  download: { ios: 'arrow.down.to.line', android: 'download', web: 'download' },
  location: { ios: 'mappin', android: 'location_on', web: 'location_on' },
  mail: { ios: 'envelope', android: 'mail', web: 'mail' },
  phone: { ios: 'phone', android: 'call', web: 'call' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  signOut: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  verified: { ios: 'checkmark.shield', android: 'verified_user', web: 'verified_user' },
} as const;
const ICON_SIZE = 24;
/** Separator inset on rows with a 24-pt leading icon: padding 16 + icon 24 + gap 12. */
const ROW_INSET = spacing['4'] + ICON_SIZE + spacing['3'];
/** The compact header fades in over the last 48 pt of the cover. */
const COMPACT_FADE = 48;
const COMPACT_HEIGHT = 52;

/** 0 while the cover is in view, 1 once it has scrolled away (`coverHeight` 0 = not measured yet: hidden). */
export function compactProgress(scrollY: number, coverHeight: number): number {
  'worklet';
  if (coverHeight <= 0) return 0;
  return interpolate(scrollY, [coverHeight - COMPACT_FADE * 2, coverHeight - COMPACT_FADE], [0, 1], Extrapolation.CLAMP);
}

/**
 * Profile tab, redesigned (client 2026-12-19, "old style"): a gradient cover hero (avatar inside the animated
 * completeness ring, name, headline, verified badge, contact chips) with "Edit profile" / "View CV" under it; a compact
 * header (small avatar + name) slides in once the cover scrolls away; the stats strip (numbers count up); the strength
 * card (segmented bar, checklist); the website profile sections (experience and education as a timeline) entering in
 * a short stagger; then Profile and Account lists and the footer. With no profile yet the website empty state replaces
 * the strength card and the sections. The lists stay on screen while the profile loads or fails, so Sign out is always
 * one tap away.
 */
export function ProfileScreen() {
  // Above 1.3x font the two header buttons are too narrow side by side (round 4).
  const stackActions = useWindowDimensions().fontScale > 1.3;
  const router = useRouter();
  const signOut = useSession((s) => s.signOut);
  const query = useCandidateMe();
  const view = queryView(query);
  const me = query.data;
  const profile = (me?.profile ?? null) as ProfileJson | null;
  const name = String(profile?.name ?? me?.name ?? '');
  // A headline saved on the server keeps plain " · "; a no-break space before the dot stops a wrapped line from
  // starting with "·" at large text (client review round 5).
  const headline = typeof profile?.headline === 'string' ? profile.headline.replace(/ ·/g, '\u00a0·') : '';
  const completeness = Math.round(Number(profile?.completeness ?? 0));
  const checklist = profile ? profileChecklist(profile) : [];
  const openBuilder = () => router.push('/profile-builder');
  const openCv = () => router.push('/cv-preview');
  const openStep = (step: number) =>
    router.push({ pathname: '/profile-builder', params: { step: String(step) } });
  const editSection = (key: SectionKey) => openStep(SECTION_STEP[key]);
  // M4: no profile yet (website "Your CV hasn't been built yet"): the one filled CTA lives in the empty card.
  const heroCta = view === 'ready' && !profile;
  const details = me && profile ? profileView(me) : null;

  const scrollY = useSharedValue(0);
  const coverHeight = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  const compactStyle = useAnimatedStyle(() => {
    const p = compactProgress(scrollY.get(), coverHeight.get());
    return { opacity: p, transform: [{ translateY: (1 - p) * -8 }] };
  });
  const onCoverLayout = (e: LayoutChangeEvent) => coverHeight.set(e.nativeEvent.layout.height);

  return (
    <Screen testID="profile.screen" edges={[]} padded={false}>
      <Animated.ScrollView
        testID="profile.scroll"
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
      >
        {view === 'loading' && (
          <View testID="profile.loading" style={styles.cover}>
            <ProfileCover testID="profile.loading.cover" />
            <View accessible accessibilityLabel="Loading" style={styles.loadingRow}>
              <Skeleton width={88} height={88} radius={radius.full} />
              <View style={styles.loadingLines}>
                <Skeleton width="70%" height={22} />
                <Skeleton width="90%" height={13} />
              </View>
            </View>
          </View>
        )}
        {(view === 'error' || view === 'offline') && (
          <ErrorState
            testID="profile.error"
            message={view === 'offline' ? "You're offline." : 'We could not load your profile.'}
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        )}
        {view === 'ready' && me && (
          <>
            <View testID="profile.hero">
              <View testID="profile.hero.cover" style={styles.cover} onLayout={onCoverLayout}>
                <ProfileCover testID="profile.hero.gradient" />
                <AvatarSection
                  testID="profile.hero.top"
                  avatarUrl={me.avatarUrl}
                  name={name}
                  ringPercent={profile ? completeness : undefined}
                  onDark
                >
                  <AppText testID="profile.name" variant="title" color="primaryForeground" numberOfLines={2}>
                    {name}
                  </AppText>
                  {headline ? (
                    <AppText testID="profile.headline" variant="secondary" color="primaryForegroundMuted">
                      {headline}
                    </AppText>
                  ) : null}
                  {details?.verified ? (
                    <View style={styles.badge}>
                      <Pill testID="profile.verified" label={details.verified} tone="brand" icon={ICONS.verified} />
                    </View>
                  ) : null}
                </AvatarSection>
                <View testID="profile.contacts" style={styles.contacts}>
                  {details?.location ? (
                    <ContactChip testID="profile.location" icon={ICONS.location}>
                      {details.location}
                    </ContactChip>
                  ) : null}
                  <ContactChip testID="profile.email" icon={ICONS.mail}>
                    {me.email ?? ''}
                  </ContactChip>
                  {details?.phone ? (
                    <ContactChip testID="profile.phone" icon={ICONS.phone} tabular>
                      {details.phone}
                    </ContactChip>
                  ) : null}
                </View>
              </View>
              {!heroCta ? (
                <View testID="profile.hero.actions" style={[styles.actions, stackActions && styles.actionsStacked]}>
                  <View testID="profile.hero.edit.slot" style={styles.action}>
                    <Button
                      testID="profile.hero.edit"
                      label="Edit profile"
                      icon={ICONS.edit}
                      variant="secondary"
                      size="md"
                      onPress={openBuilder}
                    />
                  </View>
                  <View testID="profile.hero.cv.slot" style={styles.action}>
                    <Button
                      testID="profile.hero.cv"
                      label="View CV"
                      icon={ICONS.download}
                      variant="brand"
                      size="md"
                      onPress={openCv}
                    />
                  </View>
                </View>
              ) : null}
            </View>

            {details ? (
              <View style={styles.statsWrap}>
                <ProfileStats stats={details.stats} />
              </View>
            ) : null}

            {heroCta ? (
              <View testID="profile.strength" style={styles.emptyCard}>
                <View testID="profile.empty" style={styles.empty}>
                  <AppText variant="heading" align="center" accessibilityRole="header">
                    Your CV hasn&apos;t been built yet
                  </AppText>
                  <AppText variant="secondary" color="mutedForeground" align="center">
                    ApronHanger builds your professional CV from a single structured form. Once it&apos;s done,
                    you can Quick Apply to any verified role with one tap.
                  </AppText>
                </View>
                <Button testID="profile.edit" label="Build my CV" onPress={openBuilder} />
              </View>
            ) : (
              <StrengthCard
                percent={completeness}
                checklist={checklist}
                onOpenStep={openStep}
                onComplete={openBuilder}
              />
            )}
            {details ? <ProfileSections view={details} onEdit={editSection} /> : null}
          </>
        )}

        <ListGroup testID="profile.group.profile" header="Profile" separatorInset={ROW_INSET}>
          {!heroCta ? (
            <ListRow
              testID="profile.edit"
              title="Edit profile"
              leading={<Icon name={ICONS.edit} size={ICON_SIZE} tintColor={colors.brand} />}
              onPress={openBuilder}
            />
          ) : null}
          <ListRow
            testID="profile.cv"
            title="My CV"
            leading={<Icon name={ICONS.cv} size={ICON_SIZE} tintColor={colors.brand} />}
            onPress={openCv}
          />
        </ListGroup>
        <ListGroup testID="profile.group.account" header="Account" separatorInset={ROW_INSET}>
          <ListRow
            testID="profile.settings"
            title="Settings"
            leading={<Icon name={ICONS.settings} size={ICON_SIZE} tintColor={colors.brand} />}
            onPress={() => router.push('/settings')}
          />
          <ListRow
            testID="profile.signout"
            title="Sign out"
            leading={<Icon name={ICONS.signOut} size={ICON_SIZE} tintColor={colors.mutedForeground} />}
            trailing="none"
            onPress={() => void signOut('user')}
          />
        </ListGroup>
        {/* D33: the footer closes the page (no strip of background under it). */}
        <AppFooter testID="profile.footer" />
      </Animated.ScrollView>

      {view === 'ready' && me ? (
        // Decorative: the hero above already carries the name for screen readers, and it never takes touches.
        <Animated.View
          testID="profile.compactHeader"
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.compact, compactStyle]}
        >
          <Avatar testID="profile.compactHeader.avatar" name={name} uri={me.avatarUrl} size={40} />
          <AppText variant="rowTitle" numberOfLines={1} style={styles.flex}>
            {name}
          </AppText>
        </Animated.View>
      ) : null}
    </Screen>
  );
}

/** The website contact item as a glass chip on the cover: a 14-pt icon and a 12-pt light line that wraps. */
function ContactChip({
  testID,
  icon,
  tabular,
  children,
}: {
  testID: string;
  icon: SymbolViewProps['name'];
  tabular?: boolean;
  children: ReactNode;
}) {
  return (
    <View testID={`${testID}.chip`} style={styles.chip}>
      <Icon
        testID={`${testID}.icon`}
        name={icon}
        size={14}
        tintColor={colors.primaryForeground}
        style={styles.chipIcon}
      />
      <AppText
        testID={testID}
        variant="secondary"
        color="primaryForeground"
        tabular={tabular}
        style={styles.chipText}
      >
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },
  cover: {
    overflow: 'hidden',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['5'],
    paddingBottom: spacing['5'],
    gap: spacing['3'],
  },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing['4'] },
  loadingLines: { flex: 1, gap: spacing['2'] },
  badge: { alignSelf: 'flex-start', maxWidth: '100%', marginTop: spacing['1'] },
  contacts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'] },
  // Wrapped lines (large text) keep the icon beside the first line.
  chip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing['1'] + spacing['0.5'],
    maxWidth: '100%',
    paddingHorizontal: spacing['2'] + spacing['0.5'],
    paddingVertical: spacing['1'] + spacing['0.5'],
    borderRadius: radius.full,
    backgroundColor: colors.primaryForegroundTint,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(247,251,253,0.22)',
  },
  chipIcon: { marginTop: 1 },
  chipText: { flexShrink: 1 },
  actions: {
    flexDirection: 'row',
    gap: spacing['2'],
    marginTop: spacing['3'],
    marginHorizontal: spacing['4'],
  },
  action: { flex: 1 },
  actionsStacked: { flexDirection: 'column' },
  statsWrap: { marginTop: spacing['3'] },
  empty: { gap: spacing['2'] },
  emptyCard: {
    marginTop: spacing['3'],
    marginHorizontal: spacing['4'],
    padding: spacing['4'],
    gap: spacing['4'],
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    boxShadow: shadows.card,
  },
  compact: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: COMPACT_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['3'],
    paddingHorizontal: spacing['4'],
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardEdge,
  },
});
