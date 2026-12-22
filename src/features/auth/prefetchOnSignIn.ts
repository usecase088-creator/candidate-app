// Client 2026-12-21 ("Hovering into different tabs ... there is 1 sec delay"): each tab fetched its list the first
// time it was opened, so the first switch showed a skeleton. The lists the other tabs need (My jobs: applications and
// saved jobs; Profile: the candidate row) are fetched as soon as the user is signed in, with the screens' own query
// keys and fetchers, so the screens find them in the cache and nothing is fetched twice (TanStack dedupes in-flight
// queries). Failures are silent here; the screen shows its own error state when it needs the data.
import type { QueryClient } from '@tanstack/react-query';

import { applicationsApi } from '@/features/applications/applicationsApi';
import { APPLICATIONS_KEY } from '@/features/applications/hooks/queryKeys';
import { SAVED_JOBS_KEY } from '@/features/jobs/hooks/queryKeys';
import { jobsApi } from '@/features/jobs/jobsApi';
import { CANDIDATE_ME_KEY } from '@/features/profile/hooks/useCandidateMe';

import { useSession } from './sessionStore';

type Prefetch = { queryKey: readonly string[]; queryFn: () => Promise<unknown> };

export const TAB_PREFETCHES: readonly Prefetch[] = [
  { queryKey: APPLICATIONS_KEY, queryFn: applicationsApi.list },
  { queryKey: SAVED_JOBS_KEY, queryFn: jobsApi.savedList },
  { queryKey: CANDIDATE_ME_KEY, queryFn: jobsApi.me },
];

/** Fetches what the other tabs show, into the cache. Never throws (prefetchQuery swallows errors). */
export function prefetchTabs(client: QueryClient): Promise<void> {
  return Promise.all(TAB_PREFETCHES.map((p) => client.prefetchQuery(p))).then(() => undefined);
}

/**
 * Prefetches now if the session is signed in, and again each time it becomes signed in (sign-in, restore). Returns
 * the unsubscribe function. The sign-out clearing of the cache stays in the root layout.
 */
export function startTabPrefetch(client: QueryClient): () => void {
  if (useSession.getState().status === 'signedIn') void prefetchTabs(client);
  return useSession.subscribe((state, prev) => {
    if (state.status === 'signedIn' && prev.status !== 'signedIn') void prefetchTabs(client);
  });
}
