// TanStack Query keys for the job features. Everything is cleared on sign-out (root layout).
export const JOBS_KEY = ['jobs'] as const;
export const jobKey = (id: string) => ['jobs', 'detail', id] as const;
export const similarJobsKey = (category: string, excludeId: string) =>
  ['jobs', 'similar', category, excludeId] as const;
export const SAVED_JOBS_KEY = ['saved-jobs'] as const;
export const GOV_JOBS_KEY = ['gov-jobs'] as const;
export const INTL_JOBS_KEY = ['intl-jobs'] as const;
/**
 * GET /api/candidates/me: the one cache entry for the candidate row. Performance audit 2026-12-25: the match profile
 * (Home, job details, apply) and the Profile tab used two keys for the same request, so every start fetched and parsed
 * it twice and an avatar change refreshed only one. `useCandidateMe` re-exports it; `MATCH_PROFILE_KEY` is the same key.
 */
export const CANDIDATE_ME_KEY = ['candidate', 'me'] as const;
export const MATCH_PROFILE_KEY = CANDIDATE_ME_KEY;
