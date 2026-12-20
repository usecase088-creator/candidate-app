// Review of the D36 build (2026-12-20): after applying, the app returns to Search (item 7), so the job just applied to
// is right there again. Cards and the job page mark it "Applied" from the user's own applications (the same cache entry
// as My jobs and Home's interview card: no extra request once one of them has loaded). Guests have none.
import { useQuery } from '@tanstack/react-query';

import type { Application } from '@/api/schemas/applications';
import { useIsSignedIn } from '@/features/auth/sessionStore';
import { applicationsApi } from '@/features/applications/applicationsApi';
import { APPLICATIONS_KEY } from '@/features/applications/hooks/queryKeys';

/** The user's application id for one job, or undefined: what a job card needs (it re-renders only for its own job). */
export function useAppliedId(jobId: string): string | undefined {
  const signedIn = useIsSignedIn();
  const query = useQuery({
    queryKey: APPLICATIONS_KEY,
    queryFn: applicationsApi.list,
    select: (apps: Application[]) => apps.find((a) => a.jobId === jobId)?.id,
    enabled: signedIn,
  });
  return signedIn ? query.data : undefined;
}
