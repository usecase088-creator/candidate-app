import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { ListGroup } from '@/components/ui/ListGroup';
import { ListRow } from '@/components/ui/ListRow';
import { PressableScale } from '@/components/ui/PressableScale';
import { RotatingPlaceholder } from '@/components/ui/RotatingPlaceholder';
import { Screen, useContentTopInset } from '@/components/ui/Screen';
import { useIsSignedIn, useSession } from '@/features/auth/sessionStore';
import { goToSignIn, goToSignUp } from '@/features/auth/signInGate';
import { AppText } from '@/components/ui/Text';
import type { ProfileJson } from '@/features/profile/builder/model';
import { profileStrength } from '@/features/profile/logic/profileChecklist';
import { colors, fontSizes, glass, hero, radius, shadows, spacing } from '@/theme/tokens';

import { BuildProfileBanner } from '../components/BuildProfileBanner';
import { CategoryChips } from '../components/CategoryChips';
import { HeroBanner } from '../components/HeroBanner';
import { InsightsRow } from '../components/home/InsightsRow';
import { NextUpCard } from '../components/home/NextUpCard';
import { ProfileNudgeCard } from '../components/home/ProfileNudgeCard';
import { RecentRail } from '../components/home/RecentRail';
import { TopHospitalsRail } from '../components/home/TopHospitalsRail';
import { INSIGHTS_KEY } from '../insightsApi';
import { JobList } from '../components/JobList';
import { JobListSkeleton } from '../components/JobCardSkeleton';
import { QueryStatus } from '../components/QueryStatus';
import { RecommendedRail } from '../components/RecommendedRail';
import { useFilterStore } from '../filterStore';
import { useHistoryStore } from '../historyStore';
import { jobsApi } from '../jobsApi';
import { useJobs, useMatchProfile, useRecommended } from '../hooks/useJobsData';
import { queryView } from '../hooks/queryView';
import { useNextUp } from '../hooks/useNextUp';
import { useSavedIdSet, useToggleSave } from '../hooks/useSavedJobs';
import { clockStripColor } from '../logic/heroColor';
import { applyFilters, categoriesOf, DEFAULT_FILTERS } from '../logic/filter';
import { popularRoles, topHospitals } from '../logic/homeRails';
import { hintMaxChars, searchHints } from '../logic/searchHints';
import { MATCH_PROFILE_KEY } from '../hooks/queryKeys';
import { useOpenJob } from '../useOpenJob';

type QuickLink = {
  testID: string;
  label: string;
  path: '/saved-jobs' | '/gov-jobs' | '/intl-jobs';
  /** D36 item 5: the Search tab this tile opens (the route stays for deep links and sign-in returns). */
  tab?: 'gov' | 'intl';
  icon:
    | { ios: 'heart'; android: 'favorite' }
    | { ios: 'building.columns'; android: 'account_balance' }
    | { ios: 'globe'; android: 'public' };
};

const QUICK_LINKS: QuickLink[] = [
  {
    testID: 'home.link.saved',
    label: 'Saved jobs',
    path: '/saved-jobs',
    icon: { ios: 'heart', android: 'favorite' },
  },
  {
    testID: 'home.link.gov',
    label: 'Govt jobs',
    path: '/gov-jobs',
    tab: 'gov',
    icon: { ios: 'building.columns', android: 'account_balance' },
  },
  {
    testID: 'home.link.intl',
    label: 'International jobs',
    path: '/intl-jobs',
    tab: 'intl',
    icon: { ios: 'globe', android: 'public' },
  },
];

/**
 * Home (website "Opportunities"). Client 2026-12-21: the hero starts at the top of the screen (no tab header on
 * Home) and holds the menu, brand and bell; it is a calm gradient with one big headline, the search pill and the
 * popular searches (HeroBanner). Under it: the complete-your-profile card, what's next, the insights row (profile
 * views, applies match), the three destination tiles, the top hospitals, recently viewed, recommended, the role
 * chips and the jobs. Search text, city and filters live on the Search tab (same store, so they stay when switching).
 */
/** Above this font scale the three tiles become list rows (R3 a11y P2-7: "International" broke mid-word). */
export const TILES_MAX_FONT_SCALE = 1.3;

export function HomeScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { fontScale, width } = useWindowDimensions();
  const linksAsRows = fontScale > TILES_MAX_FONT_SCALE;
  // D37 (no header): the hero and the pinned bar clear the status bar themselves (useContentTopInset, inside Screen).
  const insets = useSafeAreaInsets();
  // The hero's glows breathe only while Home is on screen.
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const signedIn = useIsSignedIn();
  const openJob = useOpenJob();
  const jobsQuery = useJobs();
  const profileQuery = useMatchProfile();
  const savedIds = useSavedIdSet();
  const { toggle } = useToggleSave();
  const category = useFilterStore((s) => s.category);
  const setCategory = useFilterStore((s) => s.setCategory);
  const setListing = useFilterStore((s) => s.setListing);
  const userName = useSession((s) => s.user?.name);
  const setQuery = useFilterStore((s) => s.setQuery);
  // The raw profile JSON (strength, next fix): the same request and cache entry as useMatchProfile.
  const meQuery = useQuery({ queryKey: MATCH_PROFILE_KEY, queryFn: jobsApi.me, enabled: signedIn });
  const next = useNextUp(signedIn);
  const viewedIds = useHistoryStore((s) => s.viewed);
  const searches = useHistoryStore((s) => s.searches);
  const hydrateHistory = useHistoryStore((s) => s.hydrate);
  useEffect(() => void hydrateHistory(), [hydrateHistory]);

  // D36 item 9: past the role chips, a pinned bar keeps the search and the chips on top while the jobs scroll.
  const [pinned, setPinned] = useState(false);
  const [chipsY, setChipsY] = useState<number | null>(null);
  // Client-eye review 2026-12-25: once the navy hero has scrolled out from behind the status bar, white content (and
  // later the white pinned bar) sits there, so the icons go dark again. From the first few points of scroll a strip
  // covers what slides under the clock (header check, same day): the hero's own colour at that height, then the page's.
  const [heroHeight, setHeroHeight] = useState<number | null>(null);
  const [heroBehindStatusBar, setHeroBehindStatusBar] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const scrollY = useSharedValue(0);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    scrollY.set(y);
    // The hero's own top padding: until then nothing has reached the clock and its gradient stays whole.
    const off = y > spacing['2'];
    if (off !== scrolled) setScrolled(off);
    const past = y > (chipsY ?? PIN_AFTER_FALLBACK);
    if (past !== pinned) setPinned(past);
    const heroThere = y < (heroHeight ?? HERO_HEIGHT_FALLBACK) - insets.top;
    if (heroThere !== heroBehindStatusBar) setHeroBehindStatusBar(heroThere);
  };
  // Light icons over the navy hero; dark over white content and the white pinned bar. Screen applies them only while
  // Home is the focused screen.
  const statusBarStyle = heroBehindStatusBar && !pinned ? 'light' : 'dark';

  const jobs = jobsQuery.data;
  const view = queryView(jobsQuery);
  const recommended = useRecommended(jobs);
  const categories = useMemo(() => categoriesOf(jobs ?? []), [jobs]);
  // Client 2026-12-21: popular searches on the hero and the top hospitals, from the loaded jobs.
  const popular = useMemo(() => (view === 'ready' ? popularRoles(jobs ?? []) : []), [jobs, view]);
  const hospitals = useMemo(() => (view === 'ready' ? topHospitals(jobs ?? []) : []), [jobs, view]);
  // Client 2026-12-21 (Naukri-style): the hero pill cycles "Try 'Cardiologist'" hints every 2 s while Home is on screen.
  // While the jobs load it starts from the fixed list, so the pill shows a hint from the first frame; the hints are
  // kept short enough for the pill at this width (client-eye review 2026-12-25: "Try 'Consultant Cardiologist in K…").
  const maxChars = hintMaxChars(width, fontScale);
  const hints = useMemo(
    () => searchHints(searches, view === 'ready' ? (jobs ?? []) : undefined, { maxChars }),
    [jobs, maxChars, searches, view],
  );
  const searchFor = (term: string) => {
    setQuery(term);
    router.navigate('/search');
  };
  const visible = useMemo(
    () => applyFilters(jobs ?? [], { ...DEFAULT_FILTERS, query: '', city: '', category }),
    [jobs, category],
  );
  // D36 item 16: the jobs opened last that are still listed, newest first.
  const recent = useMemo(() => {
    const byId = new Map((jobs ?? []).map((j) => [j.id, j]));
    return viewedIds.flatMap((id) => byId.get(id) ?? []);
  }, [jobs, viewedIds]);
  // D36 item 5: Govt and International are tabs of Search now; their tiles open Search on that tab.
  const openLink = (link: QuickLink) => {
    if (!signedIn) return goToSignIn(link.path);
    if (link.tab) {
      setListing(link.tab);
      router.navigate('/search');
    } else router.navigate({ pathname: '/applications', params: { view: 'saved' } }); // UX 7: My jobs → Saved
  };
  const onCategory = (c: string | null) => (signedIn || c === null ? setCategory(c) : goToSignIn('/'));

  const profile = profileQuery.data;
  const showPrompt = !profileQuery.isPending && !(profile && profile.completeness >= 20);
  // Website index.tsx: the guest banner; the cross hides it for this visit only (component state, not stored).
  // Signed in (client 2026-12-21): the complete-your-profile card instead, while the strength is under 100%. It waits
  // for the profile answer so it does not flash.
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const rawProfile = (meQuery.data?.profile ?? null) as unknown as ProfileJson | null;
  const strength = useMemo(() => (rawProfile ? profileStrength(rawProfile) : null), [rawProfile]);
  const percent = strength?.percent ?? 0;
  const showNudge = signedIn && meQuery.isSuccess && percent < 100 && !bannerDismissed;
  const showGuestBanner = !signedIn && !bannerDismissed;

  const header = (
    <View>
      <View testID="home.hero.wrap" onLayout={(e: LayoutChangeEvent) => setHeroHeight(e.nativeEvent.layout.height)}>
        <HeroBanner
          // The Maestro flows wait for `home.greeting` after sign-in; a guest sees `home.hero`.
          testID={signedIn ? 'home.greeting' : 'home.hero'}
          signedIn={signedIn}
          firstName={userName}
          loading={view === 'loading'}
          popular={popular}
          onPopular={searchFor}
          search={
            <SearchPill
              testID="home.search"
              hints={hints}
              paused={!focused}
              onPress={() => router.navigate({ pathname: '/search', params: { focus: '1' } })}
            />
          }
        />
      </View>
      {showNudge ? (
        <ProfileNudgeCard
          percent={percent}
          nextFix={strength?.missing[0]?.fix}
          onPress={() => router.push('/profile-builder')}
          onDismiss={() => setBannerDismissed(true)}
        />
      ) : null}
      {showGuestBanner ? (
        <BuildProfileBanner
          guest
          onCreateAccount={() => goToSignUp()}
          // D30: the form needs an account; after signing in Home offers "Fill the form".
          onBuildCv={() => goToSignIn()}
          onDismiss={() => setBannerDismissed(true)}
        />
      ) : null}
      {next ? <NextUpCard next={next} /> : null}
      <InsightsRow signedIn={signedIn} />
      {/* ListGroup brings its own 16-pt margin: the rows are not inset twice at large text. */}
      <View testID="home.links.wrap" style={linksAsRows ? styles.heroRows : styles.hero}>
        {linksAsRows ? (
          <ListGroup testID="home.links">
            {QUICK_LINKS.map((link) => (
              <ListRow
                key={link.testID}
                testID={link.testID}
                title={link.label}
                leading={
                  <Icon
                    name={{ ...link.icon, web: link.icon.android }}
                    tintColor={colors.brand}
                    size={TILE_ICON}
                  />
                }
                onPress={() => openLink(link)}
              />
            ))}
          </ListGroup>
        ) : (
          <View style={styles.tiles}>
            {QUICK_LINKS.map((link) => (
              <PressableScale
                key={link.testID}
                testID={link.testID}
                accessibilityLabel={link.label}
                onPress={() => openLink(link)}
                style={styles.tile}
              >
                {/* Review 2026-12-19: the icon in a tinted brand circle (Zomato/District shortcut tiles). */}
                <View testID={`${link.testID}.icon`} style={styles.tileIcon}>
                  <Icon
                    name={{ ...link.icon, web: link.icon.android }}
                    tintColor={colors.brand}
                    size={TILE_GLYPH}
                  />
                </View>
                <AppText
                  variant="secondary"
                  weight="medium"
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  // Tiles only show up to 1.3: all three labels stay the same size (one no longer shrank alone).
                  maxFontSizeMultiplier={TILES_MAX_FONT_SCALE}
                  align="center"
                >
                  {link.label}
                </AppText>
              </PressableScale>
            ))}
          </View>
        )}
      </View>

      {view === 'ready' && (
        <>
          <TopHospitalsRail hospitals={hospitals} onOpen={searchFor} />
          <RecentRail jobs={recent} onOpen={openJob} />
          {signedIn && <RecommendedRail jobs={recommended} showPrompt={showPrompt} onOpen={openJob} />}
          <View
            testID="home.chips"
            style={styles.chips}
            onLayout={(e: LayoutChangeEvent) => setChipsY(e.nativeEvent.layout.y)}
          >
            {/* Website: picking a category needs an account ("All Roles" has nothing to filter, so it stays open). */}
            <CategoryChips categories={categories} active={category} onChange={onCategory} />
          </View>
          {/* D36 item 28: no "Showing n of m verified roles" counter. */}
          <View style={styles.listHeading}>
            {/* Review 2026-12-20 (UX #9): Search's words; a chosen category makes it a filtered list. */}
            <AppText variant="heading">{category ? 'Results' : 'All jobs'}</AppText>
          </View>
        </>
      )}
    </View>
  );

  const footer =
    view !== 'ready' ? (
      <QueryStatus
        view={view}
        testID="home"
        error={jobsQuery.error}
        onRetry={() => void jobsQuery.refetch()}
        retrying={jobsQuery.isFetching}
        skeleton={
          // The same 16-pt gap under the tiles as the loaded chips row (review 2026-12-19: it touched the tiles).
          <View testID="home.loading.wrap" style={styles.loadingGap}>
            <JobListSkeleton testID="home.loading" />
          </View>
        }
      />
    ) : visible.length === 0 ? (
      <EmptyState
        testID="home.empty"
        title={(jobs?.length ?? 0) === 0 ? 'No open positions yet' : 'No matches'}
        message={
          (jobs?.length ?? 0) === 0
            ? 'Hospitals post roles from the recruiter portal. Check back soon or widen your search.'
            : 'Try clearing filters or searching for a different role.'
        }
      />
    ) : null;

  // Pull to refresh: the jobs, the match profile and the insights (profile views) together.
  const onRefresh = () =>
    void Promise.all([
      jobsQuery.refetch(),
      signedIn ? profileQuery.refetch() : undefined,
      signedIn ? queryClient.refetchQueries({ queryKey: INSIGHTS_KEY, type: 'active' }) : undefined,
    ]);

  return (
    <Screen testID="home.screen" edges={[]} padded={false} statusBarStyle={statusBarStyle}>
      <JobList
        onScroll={onScroll}
        testID="home.list"
        jobs={view === 'ready' ? visible : []}
        savedIds={savedIds}
        onToggleSave={toggle}
        onOpen={openJob}
        header={header}
        footer={footer}
        loading={view === 'loading'}
        refreshing={jobsQuery.isRefetching}
        onRefresh={onRefresh}
      />
      {scrolled ? (
        <StatusBackdrop
          testID="home.statusBackdrop"
          scrollY={scrollY}
          heroHeight={heroHeight ?? HERO_HEIGHT_FALLBACK}
        />
      ) : null}
      {pinned && view === 'ready' ? (
        <PinnedBar testID="home.sticky">
          <View style={styles.stickySearch}>
            <SearchPill
              testID="home.sticky.search"
              compact
              onPress={() => router.navigate({ pathname: '/search', params: { focus: '1' } })}
            />
          </View>
          <CategoryChips
            testIDPrefix="home.sticky.categories"
            categories={categories}
            active={category}
            onChange={onCategory}
          />
        </PinnedBar>
      ) : null}
    </Screen>
  );
}

/** D36 item 9: where the pinned bar appears before the chips row has been measured. */
const PIN_AFTER_FALLBACK = 600;
/** The hero's height before it has been measured (it is about this tall at font scale 1). */
const HERO_HEIGHT_FALLBACK = 480;
/**
 * D36 item 9: the white bar pinned over the top of the list. It clears the status bar itself (D37: no header above
 * it; client-eye review 2026-12-25: it sat under the clock), by what the Screen hands down.
 */
function PinnedBar({ testID, children }: { testID: string; children: ReactNode }) {
  const topInset = useContentTopInset();
  return (
    <Animated.View
      testID={testID}
      entering={FadeIn.duration(160)}
      exiting={FadeOut.duration(120)}
      style={[styles.sticky, { paddingTop: topInset + spacing['2'] }]}
    >
      {children}
    </Animated.View>
  );
}

/** Behind the clock while Home is scrolled, so nothing runs under the icons (its colour: clockStripColor). */
function StatusBackdrop({
  testID,
  scrollY,
  heroHeight,
}: {
  testID: string;
  scrollY: SharedValue<number>;
  heroHeight: number;
}) {
  const topInset = useContentTopInset();
  const tint = useAnimatedStyle(() => ({ backgroundColor: clockStripColor(scrollY.get(), topInset, heroHeight) }));
  return (
    <Animated.View
      testID={testID}
      entering={FadeIn.duration(120)}
      exiting={FadeOut.duration(120)}
      pointerEvents="none"
      style={[styles.statusBackdrop, { height: topInset }, tint]}
    />
  );
}

/** The search pill (hero and the pinned bar): one button that opens Search. */
function SearchPill({
  testID,
  onPress,
  compact = false,
  hints = [],
  paused = false,
}: {
  testID: string;
  onPress: () => void;
  compact?: boolean;
  /** Rotating "Try '...'" hints in place of the static text (the hero only; the pinned bar stays plain). */
  hints?: readonly string[];
  paused?: boolean;
}) {
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="search"
      accessibilityLabel="Search jobs by role, specialty or city"
      pressScale={0.98}
      onPress={onPress}
      style={[styles.searchPill, compact ? styles.searchPillCompact : styles.searchPillHero]}
    >
      <Icon name={MAGNIFIER} tintColor={compact ? colors.mutedForeground : hero.ink} size={SEARCH_ICON} />
      {hints.length > 0 ? (
        <RotatingPlaceholder testID={`${testID}.hint`} suggestions={hints} paused={paused} style={styles.flex} textStyle={styles.heroHint} />
      ) : (
        <AppText
          color="placeholder"
          numberOfLines={1}
          maxFontSizeMultiplier={1.5}
          style={[styles.flex, !compact && styles.heroHint]}
        >
          Search role, specialty or city
        </AppText>
      )}
      <View testID={`${testID}.cta`} style={[styles.searchCta, compact ? styles.searchCtaCompact : styles.searchCtaHero]}>
        <Icon name={ARROW} tintColor={compact ? colors.brandForeground : colors.primary} size={SEARCH_ICON} />
      </View>
    </PressableScale>
  );
}

const TILE_ICON = 22;
/** Tile icon: a 28-pt tinted circle around an 18-pt glyph. */
const TILE_CIRCLE = 28;
const TILE_GLYPH = 18;
const TILE_PAD_TOP = spacing['2'];
const TILE_PAD_BOTTOM = spacing['2'];
/** Fits the icon circle and two label lines, so a wrapped "International jobs" keeps the three tiles equal. */
const TILE_MIN_HEIGHT =
  TILE_PAD_TOP + TILE_CIRCLE + spacing['1'] + 2 * fontSizes.sm.lineHeight + TILE_PAD_BOTTOM;
const SEARCH_ICON = 18;
/** The Home search pill and its round arrow button. */
const SEARCH_PILL = 52;
const SEARCH_CTA = 36;
const SEARCH_PILL_COMPACT = 44;
const SEARCH_CTA_COMPACT = 30;
const ARROW = { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' } as const;
const MAGNIFIER = { ios: 'magnifyingglass', android: 'search', web: 'search' } as const;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // 52 pt, fully rounded: dark on the hero (client reference: a dark prompt box), white and smaller in the pinned bar.
  searchPill: {
    marginTop: spacing['4'],
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['3'],
    minHeight: SEARCH_PILL,
    paddingLeft: spacing['4'],
    paddingRight: spacing['2'],
    paddingVertical: spacing['2'],
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: glass.border,
    backgroundColor: glass.fillSolid,
  },
  searchPillHero: { borderColor: hero.searchBorder, backgroundColor: hero.searchFill },
  searchCtaHero: { backgroundColor: hero.ink },
  heroHint: { color: hero.inkSoft },
  searchPillCompact: { marginTop: 0, minHeight: SEARCH_PILL_COMPACT, boxShadow: shadows.soft },
  searchCtaCompact: { width: SEARCH_CTA_COMPACT, height: SEARCH_CTA_COMPACT },
  // D36 item 9: the pinned bar over the top of the list (white, soft shadow under it).
  sticky: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    gap: spacing['1'],
    backgroundColor: colors.background,
    boxShadow: shadows.soft,
  },
  statusBackdrop: { position: 'absolute', top: 0, left: 0, right: 0 },
  stickySearch: { paddingHorizontal: spacing['4'] },
  searchCta: {
    width: SEARCH_CTA,
    height: SEARCH_CTA,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: colors.brand,
    boxShadow: shadows.soft,
  },
  // The same 16-pt gap as between the cards above it.
  hero: { paddingHorizontal: spacing['4'], paddingTop: spacing['4'] },
  heroRows: { paddingTop: spacing['4'] },
  tiles: { flexDirection: 'row', gap: spacing['3'] },
  tile: {
    flex: 1,
    minHeight: TILE_MIN_HEIGHT,
    alignItems: 'center',
    // Icons on one line even when a label wraps ("International jobs" on narrow phones).
    justifyContent: 'flex-start',
    gap: spacing['1'],
    paddingHorizontal: spacing['1'],
    paddingTop: TILE_PAD_TOP,
    paddingBottom: TILE_PAD_BOTTOM,
    // D33: the website card (white, 16 rounded, faint edge, card shadow).
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  tileIcon: {
    width: TILE_CIRCLE,
    height: TILE_CIRCLE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: colors.brandSoft,
  },
  loadingGap: { paddingTop: spacing['4'] },
  // The rail runs to the screen edges; its side margin is inside the scroller (CategoryChips).
  chips: { paddingTop: spacing['4'] },
  // Title, then the count under it: side by side they broke at 320 pt.
  listHeading: {
    gap: spacing['0.5'],
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['5'],
    paddingBottom: spacing['3'],
  },
});
