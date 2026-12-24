// Performance audit 2026-12-25: the job details screen showed a skeleton for /api/jobs/:id although the same Job (the
// backend's formatJob, every field) was already in the list caches: /api/jobs (JOBS_KEY), the similar-jobs lists and
// the saved jobs. The details query starts from that copy and only refetches when the list copy is stale.
import type { QueryClient } from '@tanstack/react-query';

import type { Job, SavedJob } from '@/api/schemas/jobs';

import { jobsApi } from '../jobsApi';
import { jobKey, JOBS_KEY, SAVED_JOBS_KEY } from './queryKeys';

export type CachedJob = { job: Job; updatedAt: number };

const isJobList = (data: unknown): data is Job[] => Array.isArray(data);

/** The newest copy of this job in the list caches (jobs, similar jobs, saved jobs), with when it was fetched. */
export function findCachedJob(client: QueryClient, id: string): CachedJob | undefined {
  let best: CachedJob | undefined;
  const consider = (job: Job | undefined, updatedAt: number) => {
    if (job && job.id === id && (best === undefined || updatedAt > best.updatedAt)) best = { job, updatedAt };
  };
  // JOBS_KEY is a prefix of the similar-jobs keys and the detail keys; the detail entries are not arrays.
  for (const [key, data] of client.getQueriesData<unknown>({ queryKey: JOBS_KEY })) {
    if (!isJobList(data)) continue;
    const updatedAt = client.getQueryState(key)?.dataUpdatedAt ?? 0;
    for (const job of data) consider(job, updatedAt);
  }
  const saved = client.getQueryData<SavedJob[]>(SAVED_JOBS_KEY);
  if (saved) {
    const updatedAt = client.getQueryState(SAVED_JOBS_KEY)?.dataUpdatedAt ?? 0;
    for (const s of saved) consider(s.job, updatedAt);
  }
  return best;
}

/**
 * Finger down on a job card: the details entry is seeded from the list copy (so the screen never starts empty) and
 * refetched when that copy is stale, before the tap ends and the screen opens. Never throws.
 */
export function prefetchJob(client: QueryClient, id: string): Promise<void> {
  const key = jobKey(id);
  if (client.getQueryData(key) === undefined) {
    const cached = findCachedJob(client, id);
    if (cached) client.setQueryData(key, cached.job, { updatedAt: cached.updatedAt });
  }
  return client.prefetchQuery({ queryKey: key, queryFn: () => jobsApi.get(id) });
}
