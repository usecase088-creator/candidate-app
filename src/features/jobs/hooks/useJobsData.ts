// Read-only queries for the job screens. Failures are shown by each screen (queryView); nothing is retried by hand.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { Job } from '@/api/schemas/jobs';
import { useIsSignedIn } from '@/features/auth/sessionStore';

import { jobsApi } from '../jobsApi';
import { computeJobMatches, toMatchProfile } from '../logic/match';
import { findCachedJob } from './jobCache';
import {
  GOV_JOBS_KEY,
  INTL_JOBS_KEY,
  JOBS_KEY,
  jobKey,
  MATCH_PROFILE_KEY,
  similarJobsKey,
} from './queryKeys';

/** Up to 50 active jobs, with `matchPercent` because the app always sends the candidate's token. */
export const useJobs = () => useQuery({ queryKey: JOBS_KEY, queryFn: jobsApi.list });

/**
 * One job. Performance audit 2026-12-25: starts from the copy already in the list caches (same fields: the backend's
 * formatJob), so the details screen never shows a skeleton for a job the user just saw in a list, and
 * `useSimilarJobs` starts at once. The list copy's age decides whether /api/jobs/:id is refetched (staleTime).
 */
export function useJob(id: string) {
  const client = useQueryClient();
  return useQuery({
    queryKey: jobKey(id),
    queryFn: () => jobsApi.get(id),
    initialData: () => findCachedJob(client, id)?.job,
    initialDataUpdatedAt: () => findCachedJob(client, id)?.updatedAt,
  });
}

/** Website: only when the job has a category. */
export const useSimilarJobs = (job: Pick<Job, 'id' | 'category'> | undefined) =>
  useQuery({
    queryKey: similarJobsKey(job?.category ?? '', job?.id ?? ''),
    queryFn: () => jobsApi.similar(job?.category ?? '', job?.id ?? ''),
    enabled: !!job?.category,
  });

export const useGovJobs = () => useQuery({ queryKey: GOV_JOBS_KEY, queryFn: jobsApi.govList });

export const useIntlJobs = () => useQuery({ queryKey: INTL_JOBS_KEY, queryFn: jobsApi.intlList });

/** The candidate's profile, only to rank "Recommended for you". If it fails the rail uses the server's score. */
export function useMatchProfile() {
  const signedIn = useIsSignedIn();
  return useQuery({
    queryKey: MATCH_PROFILE_KEY,
    queryFn: jobsApi.me,
    select: toMatchProfile,
    staleTime: 5 * 60_000,
    // A signed-out visitor has no profile to ask for.
    enabled: signedIn,
  });
}

/** Website RecommendedRail: the 5 best matches. */
export function useRecommended(jobs: readonly Job[] | undefined) {
  const { data: profile } = useMatchProfile();
  return useMemo(() => computeJobMatches(jobs ?? [], profile).slice(0, 5), [jobs, profile]);
}
