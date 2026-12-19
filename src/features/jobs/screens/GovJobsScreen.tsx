import { FlashList } from '@shopify/flash-list';
import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { GovJob } from '@/api/schemas/jobs';
import { AppFooter } from '@/components/ui/AppFooter';
import { RefreshStrip, useBrandRefresh } from '@/components/ui/RefreshStrip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import { colors, radius, spacing } from '@/theme/tokens';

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
import { useGovJobs } from '../hooks/useJobsData';
import { deadlineInfo } from '../logic/deadline';
import { govFilter } from '../logic/gov';

const SEARCH_ICON = { ios: 'magnifyingglass', android: 'search', web: 'search' } as const;
const GOV_ICON = { ios: 'building.columns', android: 'account_balance', web: 'account_balance' } as const;
const INFO_ICON = { ios: 'info.circle', android: 'info', web: 'info' } as const;
const AUTHORITY_ICON = { ios: 'building.2', android: 'apartment', web: 'apartment' } as const;
const TILE = 34;

const NOTICE_LEAD = 'ApronHanger is not a government app and is not affiliated with any government body.';
const NOTICE_REST =
  'Listings are collected from public notifications; always apply through the official website of the authority (the "View / Apply" link).';

/**
 * Store rule (Google Play Deceptive Behavior, docs/store/STORE-RULES.md): no implied government affiliation.
 * D32 R2 (issue 18): a compact info note with "More". Round 3 review: two capped lines cut it mid-word, so collapsed it
 * draws the whole first sentence (the store-rule part) and More adds the rest. A screen reader always hears all of it.
 */
function Disclaimer() {
  const [open, setOpen] = useState(false);
  return (
    <View testID="gov.disclaimer" style={styles.disclaimer}>
      <Icon testID="gov.disclaimer.icon" name={INFO_ICON} size={18} tintColor={colors.skyText} />
      {/* "More" ends the row (client review 2026-12-12: on its own line it left a tall empty band). */}
      <View testID="gov.disclaimer.body" style={styles.disclaimerBody}>
        <AppText
          testID="gov.disclaimer.text"
          variant="secondary"
          color="foreground"
          accessibilityLabel={`${NOTICE_LEAD} ${NOTICE_REST}`}
          style={styles.flex}
        >
          {open ? `${NOTICE_LEAD} ${NOTICE_REST}` : NOTICE_LEAD}
        </AppText>
        <TextButton
          testID="gov.disclaimer.toggle"
          label={open ? 'Less' : 'More'}
          // R3 a11y P2-3: brand on the skySoft note is 4.47:1; skyText is 6.77.
          color="skyText"
          accessibilityLabel={open ? 'Show less of the notice' : 'Show the full notice'}
          onPress={() => setOpen((o) => !o)}
        />
      </View>
    </View>
  );
}

/**
 * Website gov-jobs.tsx: the table becomes one row per listing (D32). The native stack header carries the title
 * "Government jobs & exams"; the content starts with the website subtitle, the stats strip, the store disclaimer and the search.
 */
export function GovJobsScreen() {
  const query = useGovJobs();
  const openLink = useOpenLink();
  const [search, setSearch] = useState('');
  const view = queryView(query);
  const { refreshControl, pulled } = useBrandRefresh(query.isRefetching, () => void query.refetch());
  const jobs = useMemo(() => query.data ?? [], [query.data]);
  const visible = useMemo(() => govFilter(jobs, search), [jobs, search]);

  const stats =
    view === 'ready' && jobs.length > 0
      ? [
          { id: 'total', label: 'Total Listings', value: jobs.length },
          { id: 'deadline', label: 'With Deadline', value: jobs.filter((j) => j.lastDate).length },
          { id: 'open', label: 'Open-ended', value: jobs.filter((j) => !j.lastDate).length },
        ]
      : null;

  const header = (
    <View>
      <ListingHero
        testID="gov"
        tone="gov"
        icon={GOV_ICON}
        subtitle="Latest notifications — AIIMS, UPSC, State PSC, and more."
        stats={stats}
      />
      <View style={styles.header}>
        <Disclaimer />
        <ListingSearch
          testID="gov.search"
          placeholder="Search by authority or exam name…"
          accessibilityLabel="Search government jobs"
          value={search}
          onChangeText={setSearch}
        />
      </View>
    </View>
  );

  let footer = null;
  if (view !== 'ready') {
    footer = (
      <QueryStatus
        view={view}
        testID="gov"
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
        skeleton={<ListingSkeleton testID="gov.loading" />}
      />
    );
  } else if (jobs.length === 0) {
    footer = (
      <EmptyState
        testID="gov.empty"
        title="No government jobs yet"
        message="Check back soon for new listings."
        icon={GOV_ICON}
      />
    );
  } else if (visible.length === 0) {
    footer = <EmptyState testID="gov.nomatch" title="No listings match your search." icon={SEARCH_ICON} />;
  } else {
    footer = (
      <ListingFooter testID="gov.footer" shown={visible.length} total={jobs.length} noun="government" />
    );
  }

  return (
    <Screen testID="gov.screen" padded={false}>
      <FlashList
        testID="gov.list"
        data={view === 'ready' ? visible : []}
        keyExtractor={(j) => j.id}
        renderItem={({ item }) => <GovRow job={item} onOpen={openLink} />}
        ListHeaderComponent={header}
        ListFooterComponent={
          <>
            {footer}
            <AppFooter testID="gov.appFooter" />
          </>
        }
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
      />
      <RefreshStrip testID="gov.refreshStrip" visible={query.isRefetching && !pulled} />
    </Screen>
  );
}

/**
 * One listing: authority (the website's key column) beside its tile, exam name under it, then the deadline pill and
 * the website's "View / Apply" pill (grey and disabled once expired). testIDs `gov.card.{id}`, `gov.tile.{id}`,
 * `gov.apply.{id}`.
 */
const GovRow = memo(function GovRow({ job, onOpen }: { job: GovJob; onOpen: (url: string) => void }) {
  const info = deadlineInfo(job.lastDate);
  const expired = info.kind === 'expired';
  return (
    <View testID={`gov.card.${job.id}`} style={listingRowStyles.row}>
      {/* Website: the authority beside a maroon building tile, 13/600; the exam name under it at 13. */}
      <View style={styles.authority}>
        <View testID={`gov.tile.${job.id}`} style={styles.tile}>
          <Icon name={AUTHORITY_ICON} size={16} tintColor={colors.govAuthority} />
        </View>
        <AppText
          variant="label"
          weight="semibold"
          color="foreground"
          numberOfLines={2}
          maxFontSizeMultiplier={1.5}
          style={styles.flex}
        >
          {job.examAuthority}
        </AppText>
      </View>
      <AppText variant="label" weight="regular" color="prose" numberOfLines={3} maxFontSizeMultiplier={2}>
        {job.name}
      </AppText>
      <View style={listingRowStyles.actions}>
        <DeadlinePill testID={`gov.deadline.${job.id}`} info={info} />
        <ListingApplyButton
          testID={`gov.apply.${job.id}`}
          label="View / Apply"
          tone="gov"
          accessibilityLabel={`View / Apply, ${job.examAuthority}`}
          disabled={expired}
          onPress={() => onOpen(job.link)}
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
  disclaimer: {
    flexDirection: 'row',
    gap: spacing['2'],
    backgroundColor: colors.skySoft,
    borderRadius: radius.md,
    alignItems: 'center',
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['2'],
  },
  disclaimerBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  authority: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] + spacing['0.5'] },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.govAuthoritySoft,
  },
  flex: { flex: 1 },
});
