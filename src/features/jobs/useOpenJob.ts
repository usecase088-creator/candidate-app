import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import type { Job } from '@/api/schemas/jobs';

import { useHistoryStore } from './historyStore';

/** Opens the job details screen, and remembers the job for Home's "Continue where you left off" (D36 item 16). */
export function useOpenJob() {
  const router = useRouter();
  const addViewed = useHistoryStore((s) => s.addViewed);
  return useCallback(
    (job: Pick<Job, 'id'>) => {
      addViewed(job.id);
      router.push({ pathname: '/job/[id]', params: { id: job.id } });
    },
    [router, addViewed],
  );
}
