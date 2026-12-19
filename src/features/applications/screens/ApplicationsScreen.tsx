// "My Applications" (website: routes/applications.tsx): count, the nine tabs with counts, one card per application.
// The title is drawn by the TopBar (D32). Loading, error, offline and empty states are the app's own (the website
// only has an error state here). The list stays in the server's order, newest first: a fresh application must be
// the first row after Quick Apply (see APPLICATIONS_LIST_PROPS), so "needs you" is said by the amber pill and the
// action row, not by the order.
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui/EmptyState';
import { RefreshStrip, useBrandRefresh } from '@/components/ui/RefreshStrip';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { SkeletonHandoff, useSkeletonHandoff } from '@/components/ui/SkeletonHandoff';
import { AppText } from '@/components/ui/Text';
import { QueryStatus } from '@/features/jobs/components/QueryStatus';
import { queryView } from '@/features/jobs/hooks/queryView';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { ApplicationCard } from '../components/ApplicationCard';
import { StatusTabs } from '../components/StatusTabs';
import { useApplications } from '../hooks/useApplications';
import { formatFetchedTime } from '../logic/interview';
import { countByTab, inTab, type Tab } from '../logic/status';

/**
 * A new application is added at the top. FlashList would keep the old rows where they were and push the new one out of
 * sight (found on the phone after Quick Apply), so this list does not hold its position.
 */
export const APPLICATIONS_LIST_PROPS = { maintainVisibleContentPosition: { disabled: true } } as const;

export function ApplicationsScreen() {
  const router = useRouter();
  const query = useApplications();
  const view = queryView(query);
  const [tab, setTab] = useState<Tab>('All');
  const { refreshControl, pulled } = useBrandRefresh(query.isRefetching, () => void query.refetch());
  const { revealing, revealKey } = useSkeletonHandoff(view === 'loading');

  const all = useMemo(() => query.data ?? [], [query.data]);
  const counts = useMemo(() => countByTab(all), [all]);
  const list = useMemo(() => all.filter((a) => inTab(a.status, tab)), [all, tab]);
  const fetched = query.dataUpdatedAt
    ? ` · fetched at ${formatFetchedTime(new Date(query.dataUpdatedAt))}`
    : '';

  // Review D35 (#16, #17): the count and tabs sit above the list, so they stay put while it scrolls; while loading,
  // placeholders hold their place so the cards do not jump when the data lands.
  const header = (
    <View
      testID="applications.header"
      style={view === 'ready' || view === 'loading' ? styles.header : undefined}
    >
      {view === 'loading' && <HeaderSkeleton />}
      {view === 'ready' && (
        <>
          <AppText
            testID="applications.count"
            variant="secondary"
            color="mutedForeground"
            tabular
            style={styles.count}
          >
            {`${all.length} application${all.length !== 1 ? 's' : ''}`}
            {/* Website wording, kept; D32 round 2 sets it as a 12-pt muted timestamp, not a second sentence. */}
            {fetched ? (
              <AppText
                testID="applications.fetched"
                // D33: the website meta size (12); the caption ramp dropped to 11.
                variant="secondary"
                weight="regular"
                color="mutedForeground"
              >
                {fetched}
              </AppText>
            ) : null}
          </AppText>
          {/* UI round 3: the website underline tabs; the rail bleeds edge to edge. */}
          <StatusTabs value={tab} counts={counts} onChange={setTab} />
        </>
      )}
    </View>
  );

  const footer =
    view !== 'ready' ? (
      <View style={view === 'loading' ? undefined : styles.inset}>
        <QueryStatus
          view={view}
          testID="applications"
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
          skeleton={<ApplicationListSkeleton testID="applications.loading" />}
        />
      </View>
    ) : list.length === 0 ? (
      <View style={styles.inset}>
        <EmptyState
          testID="applications.empty"
          title="No applications yet"
          message="Start applying to opportunities and track your progress here."
          action={{ label: 'Browse opportunities', onPress: () => router.navigate('/') }}
        />
      </View>
    ) : null;

  return (
    <Screen testID="applications.screen" edges={[]} padded={false}>
      {header}
      <FlashList
        testID="applications.list"
        data={view === 'ready' ? list : []}
        keyExtractor={(a) => a.id}
        renderItem={({ item, index }) => (
          <SkeletonHandoff
            testID={`applications.row.${index}`}
            index={index}
            revealing={revealing}
            revealKey={revealKey}
            skeleton={<ApplicationCardSkeleton fill />}
            overlayStyle={styles.overlay}
          >
            <ApplicationCard
              application={item}
              onPress={() => router.push({ pathname: '/application/[id]', params: { id: item.id } })}
            />
          </SkeletonHandoff>
        )}
        extraData={revealing}
        ListFooterComponent={footer}
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
        {...APPLICATIONS_LIST_PROPS}
        contentContainerStyle={styles.content}
      />
      <RefreshStrip testID="applications.refreshStrip" visible={query.isRefetching && !pulled} />
    </Screen>
  );
}

/** The count line and the tab rail while loading: same heights as the real ones. */
function HeaderSkeleton() {
  return (
    <>
      <View testID="applications.count.loading" style={styles.count}>
        <Skeleton width={150} height={16} />
      </View>
      <View testID="applications.tabs.loading" style={styles.tabsSkeleton}>
        {[56, 84, 96, 104].map((w) => (
          <Skeleton key={w} width={w} height={32} radius={radius.full} />
        ))}
      </View>
    </>
  );
}

/** Three card-shaped placeholders (logo, two lines, pill, bar) so the list does not jump when the rows land. */
function ApplicationListSkeleton({ testID }: { testID: string }) {
  return (
    <View testID={testID} accessible accessibilityLabel="Loading" accessibilityRole="progressbar">
      {[0, 1, 2].map((i) => (
        <ApplicationCardSkeleton key={i} />
      ))}
    </View>
  );
}

/** One card placeholder. `fill`: stretched over a real card during the skeleton hand-off. */
function ApplicationCardSkeleton({ fill = false }: { fill?: boolean }) {
  return (
    <View style={[styles.skeleton, fill && styles.skeletonFill]}>
      <View style={styles.skeletonTop}>
        <Skeleton width={40} height={40} radius={radius.sm} />
        <View style={styles.skeletonLines}>
          <Skeleton width="65%" height={16} />
          <Skeleton width="45%" height={13} />
          <Skeleton width="35%" height={13} />
        </View>
      </View>
      <View style={styles.skeletonMeta}>
        <Skeleton width="35%" height={13} />
        <Skeleton width={96} height={22} radius={radius.full} />
      </View>
      {/* The five stage dots with their names. */}
      <View style={styles.skeletonDots}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={styles.skeletonDot}>
            <Skeleton width={20} height={20} radius={radius.full} />
            <Skeleton width={36} height={10} />
          </View>
        ))}
      </View>
      <Skeleton width="55%" height={13} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing['4'], paddingBottom: spacing['4'] },
  header: { gap: spacing['3'], paddingTop: spacing['3'], backgroundColor: colors.background },
  tabsSkeleton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['2'],
    minHeight: 48,
    paddingHorizontal: spacing['4'],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
    overflow: 'hidden',
  },
  count: { paddingHorizontal: spacing['4'] },
  inset: { paddingHorizontal: spacing['4'] },
  skeleton: {
    gap: spacing['3'],
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
    padding: spacing['4'],
    marginHorizontal: spacing['4'],
    marginBottom: spacing['3'],
  },
  skeletonFill: { flex: 1, marginHorizontal: 0, marginBottom: 0, overflow: 'hidden' },
  // The ApplicationCard: 16-pt side margins, 12-pt gap under it.
  overlay: { left: spacing['4'], right: spacing['4'], bottom: spacing['3'] },
  skeletonTop: { flexDirection: 'row', gap: spacing['3'] },
  skeletonLines: { flexGrow: 1, gap: spacing['2'] },
  skeletonMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  skeletonDots: { flexDirection: 'row' },
  skeletonDot: { flex: 1, alignItems: 'center', gap: spacing['1'] },
});
