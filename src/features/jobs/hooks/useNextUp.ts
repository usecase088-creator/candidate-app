// D36 item 17: the interview or offer waiting for the candidate, for the card at the top of Home. Reads the same
// cache entry as My Applications (APPLICATIONS_KEY), so opening Home does not cost a second request.
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { applicationsApi } from '@/features/applications/applicationsApi';
import { APPLICATIONS_KEY } from '@/features/applications/hooks/queryKeys';
import { sortNewestFirst } from '@/features/applications/logic/status';

import { nextUp, type NextUp } from '../logic/nextUp';

export function useNextUp(signedIn: boolean): NextUp | null {
  const query = useQuery({
    queryKey: APPLICATIONS_KEY,
    queryFn: applicationsApi.list,
    select: sortNewestFirst,
    // A guest has no applications; the list itself needs a session.
    enabled: signedIn,
  });
  return useMemo(() => (signedIn && query.data ? nextUp(query.data) : null), [signedIn, query.data]);
}
