import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { type SymbolViewProps } from 'expo-symbols';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { Pill } from '@/components/ui/Pill';
import { RefreshStrip, useBrandRefresh } from '@/components/ui/RefreshStrip';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppText } from '@/components/ui/Text';
import { headlineOf } from '@/features/cv/cvModel';
import { queryView } from '@/features/jobs/hooks/queryView';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { type ProfileJson } from '../builder/model';
import { AvatarSection } from '../components/AvatarSection';
import { ProfileCover } from '../components/ProfileCover';
import { ProfileSections, ProfileStats } from '../components/ProfileSections';
import { StrengthCard } from '../components/StrengthCard';
import { profileStrength } from '../logic/profileChecklist';
import { profileView, SECTION_STEP, type SectionKey } from '../logic/profileView';
import { useCandidateMe } from '../hooks/useCandidateMe';

const ICONS = {
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  location: { ios: 'mappin', android: 'location_on', web: 'location_on' },
  mail: { ios: 'envelope', android: 'mail', web: 'mail' },
  phone: { ios: 'phone', android: 'call', web: 'call' },
  verified: { ios: 'checkmark.shield', android: 'verified_user', web: 'verified_user' },
} as const;
/** The scroll edge under the tab header fades in over the first 24 pt of scrolling. */
const EDGE_FADE = 24;
const EDGE_HEIGHT = 6;

/** 0 at the top, 1 once content has scrolled 24 pt under the header. */
export function edgeProgress(scrollY: number): number {
  'worklet';
  return interpolate(scrollY, [0, EDGE_FADE], [0, 1], Extrapolation.CLAMP);
}

/**
 * "My profile" (D36 item 3): the full profile, pushed from the Profile hub (ProfileHubScreen). Before D36 this was the
 * Profile tab, redesigned (client 2026-12-19, "old style"): a gradient cover hero (avatar inside the animated
 * completeness ring, name, headline, verified badge, contact chips) with "Edit profile" / "My CV" under it; one header
 * only (client review D35: a soft edge under the tab header once content scrolls); the stats strip (numbers count up); the strength
 * card (segmented bar, checklist); the website profile sections (experience and education as a timeline) entering in
 * a short stagger. With no profile yet the website empty state replaces the strength card and the sections. The menu
 * (Settings, Sign out) and the footer links moved to the hub (D36 items 1 and 3).
 */
export function MyProfileScreen() {
  // Above 1.3x font the two header buttons are too narrow side by side (round 4).
  const stackActions = useWindowDimensions().fontScale > 1.3;
  const router = useRouter();
  const query = useCandidateMe();
  const view = queryView(query);
  const me = query.data;
  const profile = (me?.profile ?? null) as ProfileJson | null;
  const name = String(profile?.name ?? me?.name ?? '');
  // Client review D35: the same headline as the CV. A no-break space before the dot stops a wrapped line from
  // starting with "·" at large text (client review round 5).
  const headline = profile ? headlineOf(profile).replace(/ ·/g, '\u00a0·') : '';
  // Client review D35: one number from one source (profileStrength), shared with the checklist and the builder.
  const strength = profile ? profileStrength(profile) : null;
  const completeness = strength?.percent ?? 0;
  const checklist = strength?.items ?? [];
  const openBuilder = () => router.push('/profile-builder');
  const openCv = () => router.push('/cv-preview');
  const openStep = (step: number) =>
    router.push({ pathname: '/profile-builder', params: { step: String(step) } });
  const editSection = (key: SectionKey) => openStep(SECTION_STEP[key]);
  // M4: no profile yet (website "Your CV hasn't been built yet"): the one filled CTA lives in the empty card.
  const heroCta = view === 'ready' && !profile;
  const details = me && profile ? profileView(me) : null;

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  const edgeStyle = useAnimatedStyle(() => ({ opacity: edgeProgress(scrollY.get()) }));
  // Client review 2026-12-21 (reload animation): pull to refresh on every screen with server data.
  const { refreshControl, pulled } = useBrandRefresh(query.isRefetching, () => void query.refetch());

  return (
    <Screen testID="myprofile.screen" edges={[]} padded={false}>
      <RefreshStrip testID="myprofile.refreshStrip" visible={query.isRefetching && !pulled} />
      <Animated.ScrollView
        testID="profile.scroll"
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={refreshControl}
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
              <View testID="profile.hero.cover" style={styles.cover}>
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
                      <Pill
                        testID="profile.verified"
                        label={details.verified}
                        tone="brand"
                        icon={ICONS.verified}
                      />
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
                <View
                  testID="profile.hero.actions"
                  style={[styles.actions, stackActions && styles.actionsStacked]}
                >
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
                      label="My CV"
                      icon={ICONS.share}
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
                    ApronHanger builds your professional CV from a single structured form. Once it&apos;s
                    done, you can Quick Apply to any verified role with one tap.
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

      </Animated.ScrollView>

      {/* Decorative: a soft shadow under the tab header once content scrolls beneath it (client review D35). */}
      <Animated.View
        testID="profile.scrollEdge"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.edge, edgeStyle]}
      >
        <LinearGradient
          testID="profile.scrollEdge.shade"
          colors={[colors.cardEdge, 'transparent']}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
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
  edge: { position: 'absolute', top: 0, left: 0, right: 0, height: EDGE_HEIGHT },
});
