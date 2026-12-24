// Client 2026-12-21 ("Hovering into different tabs ... there is 1 sec delay"): each tab fetched its list the first
// time it was opened, so the first switch showed a skeleton. The lists the other tabs need (My jobs: applications and
// saved jobs; Profile: the candidate row) are fetched as soon as the user is signed in, with the screens' own query
// keys and fetchers, so the screens find them in the cache and nothing is fetched twice (TanStack dedupes in-flight
// queries). Failures are silent here; the screen shows its own error state when it needs the data.
//
// Performance audit 2026-12-25: two tiers instead of one burst. Tier 1 goes out with the sign-in: the jobs list
// (Home's first paint; with the token so it carries matchPercent), the candidate row and the applications (Home's
// nudge and "next up"). Tier 2 waits for the first interactions to settle plus a short delay: saved jobs,
// notifications, insights. The jobs list is also requested for a guest, the moment the stored session is known
// (before Home mounts): it is a public endpoint.
import type { QueryClient } from '@tanstack/react-query';

import { applicationsApi } from '@/features/applications/applicationsApi';
import { APPLICATIONS_KEY } from '@/features/applications/hooks/queryKeys';
import { CANDIDATE_ME_KEY, JOBS_KEY, SAVED_JOBS_KEY } from '@/features/jobs/hooks/queryKeys';
import { insightsApi, INSIGHTS_KEY } from '@/features/jobs/insightsApi';
import { jobsApi } from '@/features/jobs/jobsApi';
import { NOTIFICATIONS_KEY } from '@/features/notifications/hooks/useNotifications';
import { notificationsApi } from '@/features/notifications/notificationsApi';

import { useSession } from './sessionStore';

type Prefetch = { queryKey: readonly unknown[]; queryFn: () => Promise<unknown> };

/** Tier 1: what Home shows first. Fired the instant the session is signed in. */
export const TAB_PREFETCHES: readonly Prefetch[] = [
  { queryKey: JOBS_KEY, queryFn: jobsApi.list },
  { queryKey: CANDIDATE_ME_KEY, queryFn: jobsApi.me },
  { queryKey: APPLICATIONS_KEY, queryFn: applicationsApi.list },
];

/** Tier 2: the other tabs and Home's secondary rows. After the first interactions settle plus TIER_2_DELAY_MS. */
export const TIER_2_PREFETCHES: readonly Prefetch[] = [
  { queryKey: SAVED_JOBS_KEY, queryFn: jobsApi.savedList },
  { queryKey: NOTIFICATIONS_KEY, queryFn: notificationsApi.list },
  { queryKey: INSIGHTS_KEY, queryFn: insightsApi.get },
];

export const TIER_2_DELAY_MS = 500;

const JOBS_PREFETCH: Prefetch = { queryKey: JOBS_KEY, queryFn: jobsApi.list };

const run = (client: QueryClient, list: readonly Prefetch[]) =>
  Promise.all(list.map((p) => client.prefetchQuery(p))).then(() => undefined);

/** Fetches what the other tabs show, into the cache. Never throws (prefetchQuery swallows errors). Tier 1 only. */
export function prefetchTabs(client: QueryClient): Promise<void> {
  return run(client, TAB_PREFETCHES);
}

type IdleGlobal = {
  requestIdleCallback?: (cb: () => void) => number;
  cancelIdleCallback?: (id: number) => void;
};

/**
 * Runs `cb` once the JS thread is idle (InteractionManager is gone from this React Native; requestIdleCallback is its
 * replacement), or on the next tick where there is none (Jest). Returns a cancel function.
 */
function whenIdle(cb: () => void): () => void {
  const g = globalThis as IdleGlobal;
  if (typeof g.requestIdleCallback === 'function') {
    const id = g.requestIdleCallback(cb);
    return () => g.cancelIdleCallback?.(id);
  }
  const timer = setTimeout(cb, 0);
  return () => clearTimeout(timer);
}

/** Schedules tier 2. Returns a cancel function (sign-out or unmount before it is due). */
function scheduleTier2(client: QueryClient): () => void {
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancelIdle = whenIdle(() => {
    if (cancelled) return;
    timer = setTimeout(() => {
      if (!cancelled && useSession.getState().status === 'signedIn') void run(client, TIER_2_PREFETCHES);
    }, TIER_2_DELAY_MS);
  });
  return () => {
    cancelled = true;
    cancelIdle();
    if (timer !== undefined) clearTimeout(timer);
  };
}

/**
 * Prefetches now if the session is signed in, and again each time it becomes signed in (sign-in, restore). The jobs
 * list goes out the moment the stored session is known (signed in: with the token; guest: without). Returns the
 * unsubscribe function, which also cancels a pending tier 2. The sign-out clearing of the cache stays in the root
 * layout (its subscriber runs after this one, so nothing is prefetched into a cache that is about to be cleared).
 */
export function startTabPrefetch(client: QueryClient): () => void {
  let cancelTier2: () => void = () => undefined;
  const onSignedIn = () => {
    cancelTier2();
    void prefetchTabs(client);
    cancelTier2 = scheduleTier2(client);
  };
  if (useSession.getState().status === 'signedIn') onSignedIn();
  const unsubscribe = useSession.subscribe((state, prev) => {
    if (state.status === prev.status) return;
    if (state.status === 'signedIn') onSignedIn();
    else {
      cancelTier2();
      cancelTier2 = () => undefined;
      // A guest's Home: the public jobs list, before the screen mounts (restore() knows there is no token).
      if (prev.status === 'restoring') void client.prefetchQuery(JOBS_PREFETCH);
    }
  });
  return () => {
    cancelTier2();
    unsubscribe();
  };
}
