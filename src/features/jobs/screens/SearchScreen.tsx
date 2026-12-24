import { useFocusEffect, useIsFocused, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { consumeArrivingAfterApply } from '@/features/applications/afterApply';
import { ScrollView, Keyboard, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import type { Job } from '@/api/schemas/jobs';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Screen } from '@/components/ui/Screen';
import { SearchField } from '@/components/ui/SearchField';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppText } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import { colors, spacing } from '@/theme/tokens';

import { useIsSignedIn } from '@/features/auth/sessionStore';
import { goToSignIn } from '@/features/auth/signInGate';
import { useFirstRun } from '@/features/onboarding/firstRun';

import { ActiveFilterChips } from '../components/ActiveFilterChips';
import { JobListSkeleton } from '../components/JobCardSkeleton';
import { JobList } from '../components/JobList';
import { QueryStatus } from '../components/QueryStatus';
import { SearchExpand } from '../components/SearchExpand';
import { SearchTabs } from '../components/SearchTabs';
import { type Listing, selectFilterState, useFilterStore } from '../filterStore';
import { useHistoryStore } from '../historyStore';
import { queryView } from '../hooks/queryView';
import { useJobs } from '../hooks/useJobsData';
import { useSavedIdSet, useToggleSave } from '../hooks/useSavedJobs';
import {
  type ActiveFilterChip,
  activeFilterChips,
  activeFilterCount,
  applyFilters,
  type FilterState,
  hasActiveSearch,
} from '../logic/filter';
import { searchHints } from '../logic/searchHints';
import { suggestCorrection } from '../searchNormalize';
import { useOpenJob } from '../useOpenJob';
import { GovJobsList } from './GovJobsScreen';
import { IntlJobsList } from './IntlJobsScreen';

/** D36 item 4: how many popular roles to offer. */
const POPULAR_COUNT = 6;
/** D36 item 21: the one-tap chips above the results. */
const QUICK_TYPES = ['Full-time', 'Part-time'] as const;
const QUICK_CITY_COUNT = 3;
/** "₹10+ LPA" (the filter panel's wording): the salary chip sets the panel's minimum salary. */
const QUICK_SALARY = 10;
const CLOCK = { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' } as const;

/**
 * Review 2026-12-20: a filter set by a quick chip is shown by that chip (selected); the "Active filters" row under it
 * lists only the others, so nothing appears twice.
 */
function notInQuickChips(chips: readonly ActiveFilterChip[], f: FilterState, quickCities: string[]) {
  return chips.filter((chip) => {
    if (chip.kind === 'type') return !(QUICK_TYPES as readonly string[]).includes(chip.value);
    if (chip.kind === 'city') return !quickCities.includes(chip.value);
    if (chip.kind === 'salary') return f.minSalary !== QUICK_SALARY;
    return true;
  });
}

/** Most frequent first, ties in alphabetical order. */
function mostCommon(values: (string | null | undefined)[], count: number): string[] {
  const tally = new Map<string, number>();
  for (const v of values) if (v) tally.set(v, (tally.get(v) ?? 0) + 1);
  return [...tally.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, count)
    .map(([v]) => v);
}

type Typed = Pick<FilterState, 'query' | 'city'>;

/**
 * Client 2026-12-21 ("most perfect or close match"): when the typed search finds nothing, the same search with its
 * typos fixed (searchNormalize.ts), if that one finds something. Place spellings (Bangalore / Bengaluru) need no
 * correction: the filter already treats them as one place.
 */
function closeMatch(jobs: readonly Job[] | undefined, f: FilterState): (Typed & { results: Job[] }) | null {
  if (!jobs?.length || (!f.query.trim() && !f.city.trim())) return null;
  const fixed = suggestCorrection(f.query, f.city, jobs);
  if (!fixed) return null;
  const results = applyFilters(jobs, { ...f, ...fixed });
  return results.length > 0 ? { ...fixed, results } : null;
}

/** '"Cardiologist"', '"Kolkata"' or '"Nurse" in "Kolkata"': only the fields that were corrected. */
function searchLabel(values: Typed, changed: Record<keyof Typed, boolean>): string {
  const parts: string[] = [];
  if (changed.query) parts.push(`"${values.query.trim()}"`);
  if (changed.city) parts.push(`"${values.city.trim()}"`);
  return parts.join(' in ');
}

/** Read at the moment the user arrives (store state, not a render's copy): no search yet beyond the setup defaults. */
function nothingSearched(): boolean {
  return !hasActiveSearch(selectFilterState(useFilterStore.getState()), useFirstRun.getState().prefs);
}

/**
 * Search tab: the website's search fields, filter panel and sort for the job list. Everything is filtered on the
 * device, live; the server sends up to 50 jobs. State lives in the filter store, so it stays when the user changes tab.
 * D36 (client 2026-12-20): All · Govt · International tabs on top (item 5); with nothing searched it opens ready to
 * type, with recent searches and popular roles (item 4); one-tap filter chips above the results (item 21); no
 * "Showing n of m" counter (item 28) and no website footer (item 1).
 */
export function SearchScreen() {
  const signedIn = useIsSignedIn();
  const listingPref = useFilterStore((s) => s.listing);
  const setListing = useFilterStore((s) => s.setListing);
  // Govt and International need an account (website); a guest stays on All.
  const listing: Listing = signedIn ? listingPref : 'all';

  const onTab = (tab: Listing) => {
    setListing(tab);
    if (tab !== 'all' && !signedIn) goToSignIn('/search');
  };

  return (
    <Screen testID="search.screen" edges={[]} padded={false}>
      <View style={styles.tabs}>
        <SearchTabs value={listing} onChange={onTab} />
      </View>
      {listing === 'gov' ? (
        <GovJobsList embedded />
      ) : listing === 'intl' ? (
        <IntlJobsList embedded />
      ) : (
        <JobSearch signedIn={signedIn} />
      )}
    </Screen>
  );
}

function JobSearch({ signedIn }: { signedIn: boolean }) {
  const openJob = useOpenJob();
  const jobsQuery = useJobs();
  const savedIds = useSavedIdSet();
  const { toggle } = useToggleSave();
  const router = useRouter();

  const filterState = useFilterStore(useShallow(selectFilterState));
  const setQuery = useFilterStore((s) => s.setQuery);
  const setCity = useFilterStore((s) => s.setCity);
  const setCategory = useFilterStore((s) => s.setCategory);
  const removeFilter = useFilterStore((s) => s.removeFilter);
  const resetFilters = useFilterStore((s) => s.resetFilters);
  const toggleType = useFilterStore((s) => s.toggleType);
  const toggleCity = useFilterStore((s) => s.toggleCity);
  const setMinSalary = useFilterStore((s) => s.setMinSalary);

  const searches = useHistoryStore((s) => s.searches);
  const addSearch = useHistoryStore((s) => s.addSearch);
  const clearSearches = useHistoryStore((s) => s.clearSearches);
  const defaults = useFirstRun((s) => s.prefs);
  const hydrate = useHistoryStore((s) => s.hydrate);
  useEffect(() => void hydrate(), [hydrate]);

  const jobs = jobsQuery.data;
  const view = queryView(jobsQuery);
  const visible = useMemo(() => applyFilters(jobs ?? [], filterState), [jobs, filterState]);
  // Client 2026-12-21: nothing found -> the closest known role / city instead, unless the user asked for the typed text.
  const [literal, setLiteral] = useState<Typed | null>(null);
  const wantsLiteral = literal?.query === filterState.query && literal?.city === filterState.city;
  const correction = useMemo(
    () => (visible.length > 0 || wantsLiteral ? null : closeMatch(jobs, filterState)),
    [visible, wantsLiteral, jobs, filterState],
  );
  const results = correction?.results ?? visible;
  const corrected = {
    query: correction != null && correction.query !== filterState.query,
    city: correction != null && correction.city !== filterState.city,
  };
  const hints = useMemo(() => searchHints(searches, jobs ?? []), [searches, jobs]);
  // Eager tabs (D37 item 6): the hint rotates only while this tab is on screen, not under Home or a pushed screen.
  const isFocused = useIsFocused();
  const active = activeFilterCount(filterState);
  const allChips = useMemo(() => activeFilterChips(filterState), [filterState]);
  const total = jobs?.length ?? 0;
  const popular = useMemo(
    () =>
      mostCommon(
        (jobs ?? []).map((j: Job) => j.role),
        POPULAR_COUNT,
      ),
    [jobs],
  );
  const quickCities = useMemo(
    () =>
      mostCommon(
        (jobs ?? []).map((j: Job) => j.city),
        QUICK_CITY_COUNT,
      ),
    [jobs],
  );
  const chips = useMemo(
    () => notInQuickChips(allChips, filterState, quickCities),
    [allChips, filterState, quickCities],
  );

  // D36 item 4: results once there is something to search for, or after "See all jobs". The first-time setup's role
  // and city are defaults, not a search (review 2026-12-20).
  const searching = hasActiveSearch(filterState, defaults);
  const [browseAll, setBrowseAll] = useState(false);
  const showResults = searching || browseAll;

  // Client UI round ("search expand") and D36 item 4: with nothing searched, the card unrolls from a round search
  // button and the role field takes the keyboard. Review 2026-12-20: only when the user asks for Search: the first
  // open, a tap on the Search tab, or Home's search pill (`focus=1`). Never when the app brings the user here after
  // an application (`applied=1`), where the keyboard would cover the "Application submitted!" message, and never over
  // results. The current state is read at the moment of arrival, not from the first render: the tabs mount at
  // sign-in (D37 item 6, `lazy: false`), so the first open is the first time this screen gains focus, not its mount.
  const params = useLocalSearchParams<{ focus?: string; applied?: string }>();
  const navigation = useNavigation();
  const [focusTurn, setFocusTurn] = useState(0);
  // "See all jobs" ends when the user asks for Search again, so only the stores decide.
  const requestFocus = useCallback(() => {
    setBrowseAll(false);
    if (nothingSearched()) setFocusTurn((k) => k + 1);
  }, []);
  const arrivedAfterApply = params.applied === '1';
  const firstOpenSeen = useRef(false);
  useFocusEffect(
    useCallback(() => {
      const consumed = consumeArrivingAfterApply();
      // Arriving after an apply (flag from leaveToSearch, or the param): no keyboard over the toast, ever.
      if (consumed) {
        firstOpenSeen.current = true;
        Keyboard.dismiss();
        return;
      }
      if (firstOpenSeen.current) return;
      firstOpenSeen.current = true;
      // A tab press or Home's search pill already asked (focusTurn > 0); an arrival after an apply never does.
      if (!arrivedAfterApply) setFocusTurn((k) => (k === 0 && nothingSearched() ? 1 : k));
    }, [arrivedAfterApply]),
  );
  useEffect(() => navigation.addListener('tabPress' as never, requestFocus), [navigation, requestFocus]);
  // Home's search pill: handled while rendering when the param turns on (React's "adjust state when a prop changes"),
  // then the param is cleared so the next press counts again.
  const focusAsked = params.focus === '1';
  const [focusSeen, setFocusSeen] = useState(false);
  if (focusAsked !== focusSeen) {
    setFocusSeen(focusAsked);
    if (focusAsked) requestFocus();
  }
  useEffect(() => {
    if (focusAsked) router.setParams({ focus: undefined });
  }, [focusAsked, router]);
  const arrivedReady = focusTurn > 0 && !showResults;

  const runSearch = (text: string) => {
    setQuery(text);
    addSearch(text);
  };
  // Website: filters need an account (a guest is sent to sign-in and comes back here).
  const gated = (fn: () => void) => () => (signedIn ? fn() : goToSignIn('/search'));

  const header = (
    <View style={styles.header}>
      {/* D33: the website search card (white, radius 16, card shadow) holding both fields and the Filters button. */}
      <SearchExpand key={focusTurn} testID="search.expand" play={arrivedReady}>
        <Card testID="search.card" padding="none" style={styles.card}>
          <SearchField
            testID="search.query"
            accessibilityLabel="Role or specialty"
            placeholder="Role or specialty"
            value={filterState.query}
            onChangeText={setQuery}
            onSubmit={() => addSearch(filterState.query)}
            autoFocus={arrivedReady}
            returnKeyType="search"
            hints={hints}
            paused={!isFocused}
            inCard
          />
          <View style={styles.line} />
          <SearchField
            testID="search.city"
            accessibilityLabel="City or state"
            placeholder="City or state"
            icon={{ ios: 'mappin.and.ellipse', android: 'location_on' }}
            value={filterState.city}
            onChangeText={setCity}
            inCard
          />
          <View style={styles.line} />

          <View style={styles.toolbar}>
            <Button
              testID="search.filters"
              label={active > 0 ? `Filters (${active})` : 'Filters'}
              accessibilityLabel={active > 0 ? `Filters, ${active} active` : 'Filters'}
              variant="outline"
              size="sm"
              fullWidth={false}
              icon={{ ios: 'line.3.horizontal.decrease', android: 'tune', web: 'tune' }}
              onPress={gated(() => router.push('/filters'))}
            />
            {filterState.category ? (
              <Chip
                testID="search.category"
                label={filterState.category}
                accessibilityLabel={`${filterState.category}, tap to remove`}
                selected
                onPress={() => setCategory(null)}
                onRemove={() => setCategory(null)}
              />
            ) : null}
          </View>
        </Card>
      </SearchExpand>

      {showResults ? (
        <>
          {/* D36 item 21: one-tap filters; the full panel stays behind "Filters". */}
          {view === 'ready' && total > 0 && (
            <ScrollView
              testID="search.quick"
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={styles.quickRow}
              contentContainerStyle={styles.quick}
            >
              {QUICK_TYPES.map((t) => (
                <Chip
                  key={t}
                  testID={`search.quick.type.${t}`}
                  label={t}
                  selected={filterState.types.includes(t)}
                  onPress={gated(() => toggleType(t))}
                />
              ))}
              {quickCities.map((c) => (
                <Chip
                  key={c}
                  testID={`search.quick.city.${c}`}
                  label={c}
                  icon={{ ios: 'mappin', android: 'location_on', web: 'location_on' }}
                  selected={filterState.cities.includes(c)}
                  onPress={gated(() => toggleCity(c))}
                />
              ))}
              <Chip
                testID="search.quick.salary"
                label={`₹${QUICK_SALARY}+ LPA`}
                accessibilityLabel={`Salary ${QUICK_SALARY} LPA or more`}
                selected={filterState.minSalary >= QUICK_SALARY}
                onPress={gated(() => setMinSalary(filterState.minSalary >= QUICK_SALARY ? 0 : QUICK_SALARY))}
              />
            </ScrollView>
          )}

          {/* Website "Active filters": one removable chip per filter, then Clear all (the panel's reset). */}
          <ActiveFilterChips
            testID="search.active"
            clearTestID="search.clearFilters"
            chips={chips}
            onRemove={removeFilter}
            onClear={resetFilters}
          />

          {view === 'ready' && (
            <View testID="search.heading" style={styles.heading}>
              {/* Review 2026-12-20: "Results" over a search, "All jobs" over everything. */}
              <AppText variant="heading">{searching ? 'Results' : 'All jobs'}</AppText>
            </View>
          )}
          {view === 'ready' && correction && (
            <View testID="search.correctedTerm" style={styles.corrected}>
              <AppText variant="secondary" color="mutedForeground">
                Showing results for {searchLabel(correction, corrected)}
              </AppText>
              <TextButton
                testID="search.correctedTerm.literal"
                label={`Search for ${searchLabel(filterState, corrected)} instead`}
                onPress={() => setLiteral({ query: filterState.query, city: filterState.city })}
              />
            </View>
          )}
        </>
      ) : (
        <View testID="search.ready" style={styles.ready}>
          {searches.length > 0 && (
            <View testID="search.recent" style={styles.section}>
              <View style={styles.sectionHead}>
                <AppText variant="label" weight="semibold" color="mutedForeground" style={styles.flex}>
                  Recent searches
                </AppText>
                <TextButton
                  testID="search.recent.clear"
                  label="Clear"
                  accessibilityLabel="Clear recent searches"
                  onPress={clearSearches}
                />
              </View>
              {searches.map((s, i) => (
                <PressableScale
                  key={s}
                  testID={`search.recent.${i}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Search again for ${s}`}
                  pressScale={0.98}
                  onPress={() => runSearch(s)}
                  style={styles.recentRow}
                >
                  <Icon name={CLOCK} tintColor={colors.mutedForeground} size={18} />
                  <AppText numberOfLines={1} style={styles.flex}>
                    {s}
                  </AppText>
                </PressableScale>
              ))}
            </View>
          )}
          {/* Review 2026-12-20: placeholders while the jobs load (no jump), the offline line without network. */}
          {view === 'loading' && (
            <View testID="search.popular.loading" style={styles.popular}>
              {[88, 120, 72, 104].map((w) => (
                <Skeleton key={w} width={w} height={32} radius={16} />
              ))}
            </View>
          )}
          {(view === 'offline' || view === 'error') && (
            <QueryStatus
              view={view}
              testID="search.ready"
              error={jobsQuery.error}
              onRetry={() => void jobsQuery.refetch()}
              retrying={jobsQuery.isFetching}
              skeleton={null}
            />
          )}
          {popular.length > 0 && (
            <View testID="search.popular" style={styles.section}>
              <AppText variant="label" weight="semibold" color="mutedForeground">
                Popular roles
              </AppText>
              <View style={styles.popular}>
                {popular.map((role) => (
                  <Chip
                    key={role}
                    testID={`search.popular.role.${role}`}
                    label={role}
                    accessibilityLabel={`Search for ${role}`}
                    selected={false}
                    onPress={() => runSearch(role)}
                  />
                ))}
              </View>
            </View>
          )}
          <Button
            testID="search.browseAll"
            label="See all jobs"
            variant="outline"
            onPress={() => setBrowseAll(true)}
          />
        </View>
      )}
    </View>
  );

  const footer = !showResults ? null : view !== 'ready' ? (
    <QueryStatus
      view={view}
      testID="search"
      error={jobsQuery.error}
      onRetry={() => void jobsQuery.refetch()}
      retrying={jobsQuery.isFetching}
      skeleton={<JobListSkeleton testID="search.loading" />}
    />
  ) : results.length === 0 ? (
    <EmptyState
      testID="search.empty"
      title={total === 0 ? 'No open positions yet' : 'No matches'}
      message={
        total === 0
          ? 'Hospitals post roles from the recruiter portal. Check back soon or widen your search.'
          : 'Try clearing filters or searching for a different role.'
      }
    />
  ) : null;

  return (
    <JobList
      testID="search.list"
      jobs={showResults && view === 'ready' ? results : []}
      savedIds={savedIds}
      onToggleSave={toggle}
      onOpen={openJob}
      header={header}
      footer={footer}
      loading={showResults && view === 'loading'}
      refreshing={jobsQuery.isRefetching}
      onRefresh={() => void jobsQuery.refetch()}
    />
  );
}

const styles = StyleSheet.create({
  tabs: { paddingHorizontal: spacing['4'], paddingTop: spacing['3'], paddingBottom: spacing['1'] },
  header: { gap: spacing['3'], paddingHorizontal: spacing['4'], paddingTop: spacing['3'] },
  card: { overflow: 'hidden' },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing['2'],
    padding: spacing['3'],
  },
  // The chip rail runs to the screen edges; its margin is inside the scroller.
  quickRow: { marginHorizontal: -spacing['4'] },
  quick: { gap: spacing['2'], paddingHorizontal: spacing['4'], paddingVertical: spacing['1'] },
  heading: {
    paddingTop: spacing['2'],
    // Same gap above the first card as Home's listHeading.
    paddingBottom: spacing['3'],
  },
  // The "Showing results for" note sits between the heading and the first card.
  corrected: { gap: spacing['1'], paddingBottom: spacing['3'] },
  ready: { gap: spacing['5'], paddingTop: spacing['2'], paddingBottom: spacing['6'] },
  section: { gap: spacing['2'] },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['3'],
    minHeight: 44,
  },
  popular: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'] },
  flex: { flex: 1 },
});
