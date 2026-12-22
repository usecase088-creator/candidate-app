// The Applied part of My jobs (website "My Applications", routes/applications.tsx): count, the status tabs with counts, one card per application.
// The title is drawn by the TopBar (D32). Loading, error, offline and empty states are the app's own (the website
// only has an error state here). The list stays in the server's order, newest first: a fresh application must be
// the first row after Quick Apply (see APPLICATIONS_LIST_PROPS), so "needs you" is said by the amber pill and the
// action row, not by the order.
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';

import { useSegmentSwipe } from '@/components/ui/useSegmentSwipe';
import { EmptyState } from '@/components/ui/EmptyState';
import { RefreshHint } from '@/components/ui/RefreshHint';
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
import { APPLIED_TABS, countByTab, inTab, isInterviewStage, type Tab } from '../logic/status';

/**
 * A new application is added at the top. FlashList would keep the old rows where they were and push the new one out of
 * sight (found on the phone after Quick Apply), so this list does not hold its position.
 */
export const APPLICATIONS_LIST_PROPS = { maintainVisibleContentPosition: { disabled: true } } as const;

/**
 * `only="interviews"`: My jobs → Interviews (D36 item 2): the applications at the interview stage, without the status
 * tabs; testIDs start with `interviews.` instead of `applications.`.
 * Client 2026-12-21 (Naukri "hold and drag"): a sideways swipe on the list moves to the next or previous status tab;
 * past "All" or the last tab, `onSwipePast` tells the parent (My jobs moves to Saved or Interviews).
 */
export function ApplicationsScreen({
  only,
  onSwipePast,
}: { only?: 'interviews'; onSwipePast?: (direction: -1 | 1) => void } = {}) {
  const router = useRouter();
  const query = useApplications();
  const id = only ?? 'applications';
  const view = queryView(query);
  const [tab, setTab] = useState<Tab>('All');
  const swipe = useSegmentSwipe({
    count: APPLIED_TABS.length,
    index: Math.max(0, APPLIED_TABS.indexOf(tab)),
    onChange: (i) => setTab(APPLIED_TABS[i] ?? 'All'),
    onOverflow: onSwipePast,
    enabled: !only && view === 'ready',
    testID: `${id}.swipe`,
  });
  const { refreshControl, pulled } = useBrandRefresh(query.isRefetching, () => void query.refetch());
  const { revealing, revealKey } = useSkeletonHandoff(view === 'loading');

  const all = useMemo(
    () => (query.data ?? []).filter((a) => !only || isInterviewStage(a.status)),
    [query.data, only],
  );
  const counts = useMemo(() => countByTab(all), [all]);
  const list = useMemo(() => all.filter((a) => inTab(a.status, tab)), [all, tab]);

  // Review D35 (#16, #17): the count and tabs sit above the list, so they stay put while it scrolls; while loading,
  // placeholders hold their place so the cards do not jump when the data lands.
  const header = (
    <View testID={`${id}.header`} style={view === 'ready' || view === 'loading' ? styles.header : undefined}>
      {view === 'loading' && <HeaderSkeleton id={id} tabs={!only} />}
      {view === 'ready' && (
        <>
          <AppText
            testID={`${id}.count`}
            variant="secondary"
            color="mutedForeground"
            tabular
            style={styles.count}
          >
            {only
              ? `${all.length} interview${all.length !== 1 ? 's' : ''}`
              : `${all.length} application${all.length !== 1 ? 's' : ''}`}
            {/* D36 item 28: no website "fetched at" time; pull down to refresh. */}
          </AppText>
          {/* UI round 3: the website underline tabs; the rail bleeds edge to edge. */}
          {only ? null : <StatusTabs value={tab} counts={counts} onChange={setTab} drag={swipe.drag} />}
        </>
      )}
    </View>
  );

  const footer =
    view !== 'ready' ? (
      <View style={view === 'loading' ? undefined : styles.inset}>
        <QueryStatus
          view={view}
          testID={id}
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
          skeleton={<ApplicationListSkeleton testID={`${id}.loading`} />}
        />
      </View>
    ) : list.length === 0 ? (
      <View style={styles.inset}>
        {only ? (
          <EmptyState
            testID="interviews.empty"
            title="No interviews yet"
            message="When a hospital invites you to an interview, it shows here."
          />
        ) : all.length > 0 ? (
          // Client-eye review of e74ba69: applications, just none in this status. Not "No applications yet".
          <EmptyState
            testID="applications.tabEmpty"
            title={`Nothing in ${tab}`}
            message="None of your applications is at this stage right now."
            action={{ label: 'Show all', onPress: () => setTab('All') }}
          />
        ) : (
          <EmptyState
            testID="applications.empty"
            title="No applications yet"
            message="Start applying to opportunities and track your progress here."
            action={{ label: 'Browse opportunities', onPress: () => router.navigate('/') }}
          />
        )}
      </View>
    ) : null;

  return (
    <Screen testID={`${id}.screen`} edges={[]} padded={false}>
      {header}
      <GestureDetector gesture={swipe.gesture}>
        <View style={styles.listArea}>
          {/* Client 2026-12-21: one-time "pull down to refresh" peek (RefreshHint plays once per device). */}
          <RefreshHint testID={`${id}.hint`} enabled={view === 'ready' && list.length > 0}>
            <FlashList
              testID={`${id}.list`}
              data={view === 'ready' ? list : []}
              keyExtractor={(a) => a.id}
              renderItem={({ item, index }) => (
                <SkeletonHandoff
                  testID={`${id}.row.${index}`}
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
          </RefreshHint>
        </View>
      </GestureDetector>
      <RefreshStrip testID={`${id}.refreshStrip`} visible={query.isRefetching && !pulled} />
    </Screen>
  );
}

/** The count line and the tab rail while loading: same heights as the real ones. */
function HeaderSkeleton({ id, tabs }: { id: string; tabs: boolean }) {
  return (
    <>
      <View testID={`${id}.count.loading`} style={styles.count}>
        <Skeleton width={150} height={16} />
      </View>
      {tabs ? (
        <View testID={`${id}.tabs.loading`} style={styles.tabsSkeleton}>
          {[56, 84, 96, 104].map((w) => (
            <Skeleton key={w} width={w} height={32} radius={radius.full} />
          ))}
        </View>
      ) : null}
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
  listArea: { flex: 1 },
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
