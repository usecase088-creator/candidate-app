import { useQuery } from '@tanstack/react-query';

import { CANDIDATE_ME_KEY } from '@/features/jobs/hooks/queryKeys';
import { jobsApi } from '@/features/jobs/jobsApi';

export { CANDIDATE_ME_KEY };

/** The signed-in candidate's own record (name, avatar, profile JSON). Profile tab and the builder share it. */
export const useCandidateMe = () => useQuery({ queryKey: CANDIDATE_ME_KEY, queryFn: jobsApi.me });
