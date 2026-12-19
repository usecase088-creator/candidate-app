import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { AppFooter } from '@/components/ui/AppFooter';
import { EmptyState } from '@/components/ui/EmptyState';
import { GlassView } from '@/components/ui/GlassView';
import { Icon } from '@/components/ui/Icon';
import { ListGroup } from '@/components/ui/ListGroup';
import { ListRow } from '@/components/ui/ListRow';
import { PressableScale } from '@/components/ui/PressableScale';
import { Screen } from '@/components/ui/Screen';
import { useIsSignedIn } from '@/features/auth/sessionStore';
import { goToSignIn, goToSignUp } from '@/features/auth/signInGate';
import { AppText } from '@/components/ui/Text';
import { colors, fontSizes, glass, hero, radius, shadows, spacing } from '@/theme/tokens';

import { BuildProfileBanner } from '../components/BuildProfileBanner';
import { CategoryChips } from '../components/CategoryChips';
import { HeroAurora } from '../components/HeroAurora';
import { JobList } from '../components/JobList';
import { JobListSkeleton } from '../components/JobCardSkeleton';
import { JobTicker, type TickerItem } from '../components/JobTicker';
import { QueryStatus } from '../components/QueryStatus';
import { RecommendedRail } from '../components/RecommendedRail';
import { withAlpha } from '../components/withAlpha';
import { useFilterStore } from '../filterStore';
import { useJobs, useMatchProfile, useRecommended } from '../hooks/useJobsData';
import { queryView } from '../hooks/queryView';
import { useSavedIdSet, useToggleSave } from '../hooks/useSavedJobs';
import { applyFilters, categoriesOf, DEFAULT_FILTERS } from '../logic/filter';
import { useOpenJob } from '../useOpenJob';

type QuickLink = {
  testID: string;
  label: string;
  path: '/saved-jobs' | '/gov-jobs' | '/intl-jobs';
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
    icon: { ios: 'building.columns', android: 'account_balance' },
  },
  {
    testID: 'home.link.intl',
    label: 'International jobs',
    path: '/intl-jobs',
    icon: { ios: 'globe', android: 'public' },
  },
];

/**
 * Home (website "Opportunities"). Client 2026-12-19: a living navy aurora hero (HeroAurora: drifting blobs, light
 * sweep, tilt parallax) with the live pill, a light headline, a ticker of real openings and the white search card;
 * D33 (UI-ROUND3.md): the three destinations as white
 * tiles with depth, the recommended panel, then the jobs as separate website cards and the website footer.
 * Search text, city and filters live on the Search tab (same store, so they stay when switching tabs).
 */
/** Above this font scale the three tiles become list rows (R3 a11y P2-7: "International" broke mid-word). */
export const TILES_MAX_FONT_SCALE = 1.3;

export function HomeScreen() {
  const router = useRouter();
  const { fontScale } = useWindowDimensions();
  const linksAsRows = fontScale > TILES_MAX_FONT_SCALE;
  // The hero aurora and ticker move only while Home is on screen.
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

  const jobs = jobsQuery.data;
  const view = queryView(jobsQuery);
  const recommended = useRecommended(jobs);
  const categories = useMemo(() => categoriesOf(jobs ?? []), [jobs]);
  // The hero ticker: the first openings as they come from the API, only once the jobs are in.
  const tickerItems = useMemo<TickerItem[]>(
    () =>
      view === 'ready'
        ? (jobs ?? [])
            .slice(0, TICKER_COUNT)
            .map((j) => ({ id: j.id, title: j.role, hospital: j.hospital, city: j.city }))
        : [],
    [jobs, view],
  );
  const visible = useMemo(
    () => applyFilters(jobs ?? [], { ...DEFAULT_FILTERS, query: '', city: '', category }),
    [jobs, category],
  );

  const profile = profileQuery.data;
  const showPrompt = !profileQuery.isPending && !(profile && profile.completeness >= 20);
  // Website index.tsx: the banner shows while there is no profile (a guest never has one); the cross hides it for
  // this visit only (component state, not stored). Signed in, it waits for the answer so it does not flash.
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const noProfile = signedIn ? profileQuery.isSuccess && profile == null : true;
  const showBanner = noProfile && !bannerDismissed;

  const header = (
    <View>
      {/* Website routes/index.tsx: the slim build strip sits above the hero, full width. */}
      {showBanner &&
        (signedIn ? (
          <BuildProfileBanner
            guest={false}
            onFillForm={() => router.push('/profile-builder')}
            onDismiss={() => setBannerDismissed(true)}
          />
        ) : (
          <BuildProfileBanner
            guest
            onCreateAccount={() => goToSignUp()}
            // D30: the form needs an account; after signing in Home offers "Fill the form".
            onBuildCv={() => goToSignIn()}
            onDismiss={() => setBannerDismissed(true)}
          />
        ))}
      <HeroAurora testID="home.hero" paused={!focused}>
        <LivePill />
        <AppText variant="display" accessibilityRole="header" style={styles.headline}>
          Your next clinical role, <Text style={styles.curated}>curated</Text> for you.
        </AppText>
        {/* Found on the phone at 2.0: the subtitle doubled and the hero ate the screen. Capped at 1.3. */}
        <AppText
          testID="home.hero.subtitle"
          variant="body"
          maxFontSizeMultiplier={1.3}
          style={styles.subtitle}
        >
          {/* A no-break space keeps the dash with "India" (review 2026-12-19: it dangled alone at a line end). */}
          {'Browse verified healthcare openings across India\u00A0— salary disclosed, credentials checked.'}
        </AppText>
        <View style={styles.ticker}>
          <JobTicker
            testID="home.hero.ticker"
            items={tickerItems}
            loading={view === 'loading'}
            paused={!focused}
            onOpen={(id) => openJob({ id })}
          />
        </View>
        {/* One pill (Raj 2026-12-19, app-friendly): magnifier, one prompt, a round brand arrow. Opens Search. */}
        <PressableScale
          testID="home.search"
          accessibilityRole="search"
          accessibilityLabel="Search jobs by role, specialty or city"
          pressScale={0.98}
          onPress={() => router.navigate('/search')}
          style={styles.searchPill}
        >
          <Icon name={MAGNIFIER} tintColor={colors.mutedForeground} size={SEARCH_ICON} />
          <AppText color="placeholder" numberOfLines={1} maxFontSizeMultiplier={1.5} style={styles.flex}>
            Search role, specialty or city
          </AppText>
          <View testID="home.search.cta" style={styles.searchCta}>
            <Icon name={ARROW} tintColor={colors.brandForeground} size={SEARCH_ICON} />
          </View>
        </PressableScale>
      </HeroAurora>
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
                onPress={() => (signedIn ? router.push(link.path) : goToSignIn(link.path))}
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
                onPress={() => (signedIn ? router.push(link.path) : goToSignIn(link.path))}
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
          {signedIn && <RecommendedRail jobs={recommended} showPrompt={showPrompt} onOpen={openJob} />}
          <View testID="home.chips" style={styles.chips}>
            <CategoryChips
              categories={categories}
              active={category}
              // Website: picking a category needs an account ("All Roles" has nothing to filter, so it stays open).
              onChange={(c) => (signedIn || c === null ? setCategory(c) : goToSignIn('/'))}
            />
          </View>
          <View style={styles.listHeading}>
            <AppText variant="heading" style={styles.flex}>
              All Opportunities
            </AppText>
            <AppText testID="home.count" variant="secondary" color="mutedForeground">
              {`Showing ${visible.length} of ${jobs?.length ?? 0} verified roles`}
            </AppText>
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

  return (
    <Screen testID="home.screen" edges={[]} padded={false}>
      <JobList
        testID="home.list"
        jobs={view === 'ready' ? visible : []}
        savedIds={savedIds}
        onToggleSave={toggle}
        onOpen={openJob}
        header={header}
        footer={footer}
        trailer={<AppFooter testID="home.footer" />}
        loading={view === 'loading'}
        refreshing={jobsQuery.isRefetching}
        onRefresh={() =>
          void Promise.all([jobsQuery.refetch(), signedIn ? profileQuery.refetch() : undefined])
        }
      />
    </Screen>
  );
}

/** Openings shown in the hero ticker. */
const TICKER_COUNT = 8;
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
const PULSE_DOT = 8;
const ARROW = { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' } as const;
const MAGNIFIER = { ios: 'magnifyingglass', android: 'search', web: 'search' } as const;

/** Website badge: glass pill with a brand dot that pings (animate-ping); a still dot with Reduce Motion. */
function LivePill() {
  const reduceMotion = useReducedMotion();
  const ping = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    ping.set(withRepeat(withTiming(1, { duration: 1200, easing: Easing.out(Easing.cubic) }), -1, false));
  }, [reduceMotion, ping]);
  const ring = useAnimatedStyle(() => ({
    opacity: 0.6 * (1 - ping.get()),
    transform: [{ scale: 1 + ping.get() * 1.2 }],
  }));
  return (
    <GlassView testID="home.hero.badge" style={styles.badge}>
      <View style={styles.pulse} accessible={false}>
        {reduceMotion ? null : <Animated.View style={[styles.pulseDot, styles.pulseRing, ring]} />}
        <View style={styles.pulseDot} />
      </View>
      <AppText variant="caption" color="primary" numberOfLines={2} style={styles.shrink}>
        Verified hospitals · Live openings
      </AppText>
    </GlassView>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing['2'],
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['1'] + spacing['0.5'],
    borderRadius: radius.full,
    borderColor: withAlpha(colors.brand, 0.25),
  },
  pulse: { width: PULSE_DOT, height: PULSE_DOT },
  pulseDot: {
    width: PULSE_DOT,
    height: PULSE_DOT,
    borderRadius: PULSE_DOT / 2,
    backgroundColor: colors.brand,
  },
  pulseRing: { position: 'absolute' },
  shrink: { flexShrink: 1 },
  // Light ink on the navy aurora (HeroAurora); the search card stays white for contrast.
  headline: { marginTop: spacing['3'], color: hero.ink },
  curated: { color: hero.accent },
  subtitle: { marginTop: spacing['2'], color: hero.inkSoft },
  ticker: { marginTop: spacing['3'] },
  // White glass pill on the navy hero: 52 pt, fully rounded, pop shadow.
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
    boxShadow: shadows.pop,
  },
  searchCta: {
    width: SEARCH_CTA,
    height: SEARCH_CTA,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: colors.brand,
    boxShadow: shadows.soft,
  },
  hero: { paddingHorizontal: spacing['4'], paddingTop: spacing['2'] },
  heroRows: { paddingTop: spacing['2'] },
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
  flex: { flex: 1 },
});
