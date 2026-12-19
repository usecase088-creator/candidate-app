import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { StyleSheet, View } from 'react-native';

import { AppFooter } from '@/components/ui/AppFooter';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { SearchField } from '@/components/ui/SearchField';
import { AppText } from '@/components/ui/Text';
import { colors, spacing } from '@/theme/tokens';

import { useIsSignedIn } from '@/features/auth/sessionStore';
import { goToSignIn } from '@/features/auth/signInGate';

import { ActiveFilterChips } from '../components/ActiveFilterChips';
import { JobListSkeleton } from '../components/JobCardSkeleton';
import { JobList } from '../components/JobList';
import { QueryStatus } from '../components/QueryStatus';
import { SearchExpand } from '../components/SearchExpand';
import { selectFilterState, useFilterStore } from '../filterStore';
import { queryView } from '../hooks/queryView';
import { useJobs } from '../hooks/useJobsData';
import { useSavedIdSet, useToggleSave } from '../hooks/useSavedJobs';
import { activeFilterChips, activeFilterCount, applyFilters } from '../logic/filter';
import { useOpenJob } from '../useOpenJob';

/**
 * Search tab: the website's search fields, filter panel and sort for the job list. Everything is filtered on the
 * device, live; the server sends up to 50 jobs and the app shows what the website shows. State lives in the filter
 * store, so it stays when the user changes tab.
 */
export function SearchScreen() {
  const signedIn = useIsSignedIn();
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

  const jobs = jobsQuery.data;
  const view = queryView(jobsQuery);
  const visible = useMemo(() => applyFilters(jobs ?? [], filterState), [jobs, filterState]);
  const active = activeFilterCount(filterState);
  const chips = useMemo(() => activeFilterChips(filterState), [filterState]);
  const total = jobs?.length ?? 0;

  // Client UI round ("search expand"): arriving on Search with nothing typed, the card unrolls from a round search
  // button. With a search already typed it stays put (the user is coming back to their results).
  const empty = !filterState.query && !filterState.city;
  const [expandKey, setExpandKey] = useState(0);
  const [playExpand, setPlayExpand] = useState(empty);
  useFocusEffect(
    useCallback(() => {
      setPlayExpand(empty);
      if (empty) setExpandKey((k) => k + 1);
      // Only on arrival: typing must not replay it.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  // D32: two compact search fields (role, then city), a small Filters button with its count, the category as a
  // removable chip, the active filters as removable chips (+ Clear all), then the results heading with the count.
  const header = (
    <View style={styles.header}>
      {/* D33: the website search card (white, radius 16, card shadow) holding both fields and the Filters button. */}
      {/* Client review 2026-12-12: the same look as the Home search card: white card, the fields as lines in it. */}
      <SearchExpand key={expandKey} testID="search.expand" play={playExpand}>
        <Card testID="search.card" padding="none" style={styles.card}>
          <SearchField
            testID="search.query"
            accessibilityLabel="Role or specialty"
            placeholder="Role or specialty"
            value={filterState.query}
            onChangeText={setQuery}
            returnKeyType="next"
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
              // Website: filters need an account (a guest is sent to sign-in and comes back here).
              onPress={() => (signedIn ? router.push('/filters') : goToSignIn('/search'))}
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
          <AppText variant="heading" style={styles.flex}>
            All Opportunities
          </AppText>
          <AppText testID="search.count" variant="secondary" color="mutedForeground">
            {`Showing ${visible.length} of ${total} verified roles`}
          </AppText>
        </View>
      )}
    </View>
  );

  const footer =
    view !== 'ready' ? (
      <QueryStatus
        view={view}
        testID="search"
        error={jobsQuery.error}
        onRetry={() => void jobsQuery.refetch()}
        retrying={jobsQuery.isFetching}
        skeleton={<JobListSkeleton testID="search.loading" />}
      />
    ) : visible.length === 0 ? (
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
    <Screen testID="search.screen" edges={[]} padded={false}>
      <JobList
        testID="search.list"
        jobs={view === 'ready' ? visible : []}
        savedIds={savedIds}
        onToggleSave={toggle}
        onOpen={openJob}
        header={header}
        footer={footer}
        trailer={<AppFooter testID="search.appFooter" />}
        loading={view === 'loading'}
        refreshing={jobsQuery.isRefetching}
        onRefresh={() => void jobsQuery.refetch()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing['3'], paddingHorizontal: spacing['4'], paddingTop: spacing['4'] },
  card: { overflow: 'hidden' },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing['2'],
    padding: spacing['3'],
  },
  // Title, then the count under it: side by side they broke at 320 pt.
  heading: {
    gap: spacing['0.5'],
    paddingTop: spacing['2'],
    // Same gap above the first card as Home's listHeading.
    paddingBottom: spacing['3'],
  },
  flex: { flex: 1 },
});
