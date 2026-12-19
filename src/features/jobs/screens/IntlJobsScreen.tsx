import { FlashList } from '@shopify/flash-list';
import { memo, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { IntlJob } from '@/api/schemas/jobs';
import { AppFooter } from '@/components/ui/AppFooter';
import { RefreshStrip, useBrandRefresh } from '@/components/ui/RefreshStrip';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pill } from '@/components/ui/Pill';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { spacing } from '@/theme/tokens';

import { QueryStatus } from '../components/QueryStatus';
import {
  DeadlinePill,
  ListingApplyButton,
  ListingFooter,
  ListingHero,
  ListingSearch,
  ListingSkeleton,
  listingRowStyles,
} from '../components/listings/ListingParts';
import { useOpenLink } from '../components/listings/useOpenLink';
import { queryView } from '../hooks/queryView';
import { useIntlJobs } from '../hooks/useJobsData';
import { deadlineInfo } from '../logic/deadline';
import { ALL_COUNTRIES, countriesOf, intlFilter, visaTone } from '../logic/intl';

const SEARCH_ICON = { ios: 'magnifyingglass', android: 'search', web: 'search' } as const;
const GLOBE_ICON = { ios: 'globe', android: 'public', web: 'public' } as const;

/**
 * Website foreign-jobs.tsx: the 11-column table becomes one 5-line row per listing (D32). The native stack header
 * carries the title "International healthcare jobs"; the content starts with the subtitle, the stats strip, search and country chips.
 */
export function IntlJobsScreen() {
  const query = useIntlJobs();
  const openLink = useOpenLink();
  const [search, setSearch] = useState('');
  const [country, setCountry] = useState(ALL_COUNTRIES);
  const view = queryView(query);
  const { refreshControl, pulled } = useBrandRefresh(query.isRefetching, () => void query.refetch());
  const jobs = useMemo(() => query.data ?? [], [query.data]);
  const countries = useMemo(() => countriesOf(jobs), [jobs]);
  const visible = useMemo(() => intlFilter(jobs, search, country), [jobs, search, country]);
  const flagOf = (c: string) =>
    c === ALL_COUNTRIES ? '🌍' : (jobs.find((j) => j.country === c)?.countryFlag ?? '');

  const stats =
    view === 'ready' && jobs.length > 0
      ? [
          { id: 'total', label: 'Total Listings', value: jobs.length },
          { id: 'countries', label: 'Countries', value: new Set(jobs.map((j) => j.country)).size },
          {
            id: 'sponsorship',
            label: 'With Sponsorship',
            value: jobs.filter((j) => j.visaSponsorship === 'Sponsorship').length,
          },
        ]
      : null;

  const header = (
    <View>
      <ListingHero
        testID="intl"
        tone="intl"
        icon={GLOBE_ICON}
        subtitle="Verified international listings — salary disclosed, visa status included."
        stats={stats}
      />
      <View style={styles.header}>
        <ListingSearch
          testID="intl.search"
          placeholder="Search by role, specialty, city…"
          accessibilityLabel="Search international jobs"
          value={search}
          onChangeText={setSearch}
        />
        {view === 'ready' && jobs.length > 0 && (
          // The chip row bleeds to the screen edges so the last chip scrolls out instead of clipping at the margin.
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipsRow}
            contentContainerStyle={styles.chips}
          >
            {countries.map((c) => (
              <Chip
                key={c}
                testID={`intl.country.${c}`}
                label={`${flagOf(c)} ${c}`.trim()}
                selected={country === c}
                onPress={() => setCountry(c)}
              />
            ))}
          </ScrollView>
        )}
      </View>
    </View>
  );

  let footer = null;
  if (view !== 'ready') {
    footer = (
      <QueryStatus
        view={view}
        testID="intl"
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
        skeleton={<ListingSkeleton testID="intl.loading" tall />}
      />
    );
  } else if (jobs.length === 0) {
    footer = (
      <EmptyState
        testID="intl.empty"
        title="No international jobs yet"
        message="International listings are posted by our team. Check back soon."
        icon={GLOBE_ICON}
      />
    );
  } else if (visible.length === 0) {
    footer = (
      <EmptyState
        testID="intl.nomatch"
        title="No listings match your search."
        message="Try a different keyword or country."
        icon={SEARCH_ICON}
      />
    );
  } else {
    footer = (
      <ListingFooter testID="intl.footer" shown={visible.length} total={jobs.length} noun="international" />
    );
  }

  return (
    <Screen testID="intl.screen" padded={false}>
      <FlashList
        testID="intl.list"
        data={view === 'ready' ? visible : []}
        keyExtractor={(j) => j.id}
        renderItem={({ item }) => <IntlRow job={item} onOpen={openLink} />}
        ListHeaderComponent={header}
        ListFooterComponent={
          <>
            {footer}
            <AppFooter testID="intl.appFooter" />
          </>
        }
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
      />
      <RefreshStrip testID="intl.refreshStrip" visible={query.isRefetching && !pulled} />
    </Screen>
  );
}

const joinParts = (parts: readonly (string | null | undefined)[]) =>
  parts
    .map((p) => p?.trim() ?? '')
    .filter(Boolean)
    .join(' · ');

/**
 * One listing: position; specialty · city · flag country; pay scale; experience · qualification · license (empty
 * parts dropped); then the visa and deadline pills with the website's "Apply" pill (grey and disabled once expired). testIDs `intl.card.{id}`, `intl.payscale.{id}`, `intl.visa.{id}`, `intl.apply.{id}`.
 */
const IntlRow = memo(function IntlRow({ job, onOpen }: { job: IntlJob; onOpen: (url: string) => void }) {
  // Website foreign-jobs.tsx: no deadline reads "Open" (gov keeps "No deadline").
  const info = deadlineInfo(job.lastDate, undefined, 'Open');
  const expired = info.kind === 'expired';
  const where = joinParts([job.specialty, job.city, `${job.countryFlag} ${job.country}`.trim()]);
  const requirements = joinParts([job.experience, job.qualification, job.license]);
  return (
    <View testID={`intl.card.${job.id}`} style={listingRowStyles.row}>
      <View style={listingRowStyles.text}>
        <AppText variant="rowTitle" color={expired ? 'mutedForeground' : 'foreground'} numberOfLines={2}>
          {job.jobPosition}
        </AppText>
        <AppText variant="secondary" color="mutedForeground" numberOfLines={2}>
          {where}
        </AppText>
        <AppText
          testID={`intl.payscale.${job.id}`}
          variant="body"
          weight="semibold"
          tabular
          numberOfLines={2}
        >
          {job.payscale || '—'}
        </AppText>
        {requirements ? (
          <AppText variant="secondary" color="mutedForeground" numberOfLines={2}>
            {requirements}
          </AppText>
        ) : null}
      </View>
      <View style={listingRowStyles.actions}>
        <View style={listingRowStyles.pills}>
          {/* Website: an empty visa value is a dash; the app leaves the pill out. */}
          {job.visaSponsorship.trim() ? (
            <Pill
              testID={`intl.visa.${job.id}`}
              tone={visaTone(job.visaSponsorship)}
              label={job.visaSponsorship}
            />
          ) : null}
          <DeadlinePill testID={`intl.deadline.${job.id}`} info={info} />
        </View>
        <ListingApplyButton
          testID={`intl.apply.${job.id}`}
          label="Apply"
          tone="intl"
          accessibilityLabel={`Apply, ${job.jobPosition}`}
          disabled={expired}
          onPress={() => onOpen(job.applyLink)}
        />
      </View>
    </View>
  );
});

// D33: the hero band runs edge to edge; the header keeps its own 16-pt inset; rows are inset cards.
const styles = StyleSheet.create({
  header: {
    gap: spacing['3'],
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['3'],
    paddingBottom: spacing['3'],
  },
  chipsRow: { marginHorizontal: -spacing['4'] },
  chips: {
    gap: spacing['2'],
    paddingHorizontal: spacing['4'],
    paddingVertical: spacing['2'] /* >= the chip hitSlop: Android clips touches outside the rail */,
  },
});
