import { FlashList } from '@shopify/flash-list';
import type { ReactElement } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, StyleSheet, View } from 'react-native';

import type { Job } from '@/api/schemas/jobs';
import { RefreshHint } from '@/components/ui/RefreshHint';
import { RefreshStrip, useBrandRefresh } from '@/components/ui/RefreshStrip';
import { useIsSignedIn } from '@/features/auth/sessionStore';
import { SkeletonHandoff, useSkeletonHandoff } from '@/components/ui/SkeletonHandoff';
import { spacing } from '@/theme/tokens';

import { JobCardSkeleton } from './JobCardSkeleton';
import { JobRow } from './JobRow';

type Props = {
  testID: string;
  jobs: readonly Job[];
  savedIds: ReadonlySet<string>;
  onToggleSave: (job: Job) => void;
  onOpen: (job: Job) => void;
  header?: ReactElement | null;
  /** Rendered under the header when `jobs` is empty, or instead of the jobs while loading/failed. */
  footer?: ReactElement | null;
  /** Full-width block after everything else (Home: the website footer). */
  trailer?: ReactElement | null;
  /** True while the first load runs: when it ends, the first rows dissolve from their skeleton (hand-off). */
  loading?: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  /** Home's pinned search bar (D36 item 9) follows the scroll position. */
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /**
   * One-time "Pull down to refresh" peek (client review 2026-12-21) once a signed-in user sees jobs here. On by
   * default; a list that sits under its own moving header can turn it off.
   */
  hint?: boolean;
};

/** FlashList of job cards (Home, Search, Saved; D33 website cards with a 12-pt gap). The server sends at most 50 jobs, so there is no paging. */
export function JobList({
  testID,
  jobs,
  savedIds,
  onToggleSave,
  onOpen,
  header,
  footer,
  trailer,
  loading = false,
  refreshing,
  onRefresh,
  onScroll,
  hint = true,
}: Props) {
  const { refreshControl, pulled } = useBrandRefresh(refreshing, onRefresh);
  const { revealing, revealKey } = useSkeletonHandoff(loading);
  const signedIn = useIsSignedIn();
  return (
    <RefreshHint testID={`${testID}.hint`} enabled={hint && signedIn && !loading && jobs.length > 0}>
      <FlashList
        testID={testID}
        data={jobs}
        keyExtractor={(j) => j.id}
        renderItem={({ item, index }) => (
          <SkeletonHandoff
            testID={`${testID}.row.${index}`}
            index={index}
            revealing={revealing}
            revealKey={revealKey}
            skeleton={<JobCardSkeleton fill />}
            overlayStyle={styles.overlay}
          >
            <JobRow job={item} saved={savedIds.has(item.id)} onToggleSave={onToggleSave} onOpen={onOpen} />
          </SkeletonHandoff>
        )}
        extraData={[savedIds, revealing]}
        ListHeaderComponent={header}
        ListFooterComponent={
          footer || trailer ? (
            <>
              {footer ? <View style={styles.footer}>{footer}</View> : null}
              {trailer}
            </>
          ) : null
        }
        refreshControl={refreshControl}
        onScroll={onScroll}
        scrollEventThrottle={onScroll ? 32 : undefined}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={trailer ? undefined : styles.content}
      />
      <RefreshStrip testID={`${testID}.refreshStrip`} visible={refreshing && !pulled} />
    </RefreshHint>
  );
}

// D33: each card brings its own 16-pt side margins and 12-pt gap; headers and footers bring their own margins.
const styles = StyleSheet.create({
  content: { paddingBottom: spacing['6'] },
  footer: { paddingHorizontal: spacing['4'] },
  // The JobRow card: 16-pt side margins, 12-pt gap under it.
  overlay: { left: spacing['4'], right: spacing['4'], bottom: spacing['3'] },
});
