// Home insights (client 2026-12-21): profile views and applies match over the last 7 days.
import { useQuery } from '@tanstack/react-query';

import { api } from '@/api/client';
import { InsightsSchema } from '@/api/schemas/insights';
import { ApiError } from '@/api/errors';

export const INSIGHTS_DAYS = 7;
export const INSIGHTS_KEY = ['insights', INSIGHTS_DAYS] as const;

export const insightsApi = {
  get: () => api.get(`/api/candidates/me/insights?days=${INSIGHTS_DAYS}`, InsightsSchema),
};

/** A backend without the endpoint (404): the row is simply not shown; nothing to retry. */
export const isUnsupported = (e: unknown) => e instanceof ApiError && e.status === 404;

export function useInsights(signedIn: boolean) {
  return useQuery({
    queryKey: INSIGHTS_KEY,
    queryFn: insightsApi.get,
    enabled: signedIn,
    staleTime: 5 * 60_000,
    retry: (count, e) => !isUnsupported(e) && count < 2,
  });
}
