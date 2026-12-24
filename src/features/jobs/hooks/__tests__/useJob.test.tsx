// Performance audit 2026-12-25: job details from the list cache (no skeleton) and a prefetch when the finger lands
// on a card, before the tap ends.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/components/ui/Toast';
import { resetSessionForTests } from '@/features/auth/sessionStore';
import { createGate } from '@/test/msw/gate';
import { API } from '@/test/msw/handlers';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';

import { JobRow } from '../../components/JobRow';
import { findCachedJob, prefetchJob } from '../jobCache';
import { jobKey, JOBS_KEY, SAVED_JOBS_KEY, similarJobsKey } from '../queryKeys';
import { useJob, useSimilarJobs } from '../useJobsData';

const listed = makeJob({ id: 'j1', role: 'Staff Nurse', category: 'Nurses' });
const savedOnly = makeJob({ id: 'j2', role: 'ICU Nurse', category: 'Nurses' });
const fromDetails = makeJob({ id: 'j1', role: 'Staff Nurse (fresh)', category: 'Nurses' });

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <SafeAreaProvider
    initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}
  >
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  </SafeAreaProvider>
);

beforeEach(() => {
  resetSessionForTests();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000, gcTime: Infinity } } });
});
afterEach(() => client.clear());

const seedLists = () => {
  client.setQueryData(JOBS_KEY, [listed]);
  client.setQueryData(SAVED_JOBS_KEY, [{ savedAt: '2026-12-01T09:00:00.000Z', job: savedOnly }]);
};

describe('findCachedJob', () => {
  it('finds the job in the jobs list, the saved jobs and a similar-jobs list, never in a details entry', () => {
    seedLists();
    client.setQueryData(similarJobsKey('Nurses', 'x'), [makeJob({ id: 'j3' })]);
    client.setQueryData(jobKey('j4'), makeJob({ id: 'j4' }));
    expect(findCachedJob(client, 'j1')?.job.role).toBe('Staff Nurse');
    expect(findCachedJob(client, 'j2')?.job.role).toBe('ICU Nurse');
    expect(findCachedJob(client, 'j3')?.job.id).toBe('j3');
    expect(findCachedJob(client, 'j4')).toBeUndefined();
    expect(findCachedJob(client, 'nope')).toBeUndefined();
  });
});

describe('useJob', () => {
  it('renders from the list cache without a loading state, and does not refetch a fresh copy', async () => {
    const backend = installJobsBackend({ jobs: [fromDetails] });
    seedLists();
    const { result } = await renderHook(() => useJob('j1'), { wrapper });
    expect(result.current.isPending).toBe(false);
    expect(result.current.data?.role).toBe('Staff Nurse');
    await new Promise((r) => setTimeout(r, 30));
    expect(backend.calls).toEqual([]);
  });

  it('refetches in the background when the list copy is stale, keeping the cached job on screen meanwhile', async () => {
    const backend = installJobsBackend({ jobs: [fromDetails] });
    const gate = createGate();
    server.use(
      http.get(`${API}/api/jobs/:id`, async ({ request }) => {
        backend.calls.push(`GET ${new URL(request.url).pathname}`);
        await gate.wait();
        return HttpResponse.json(fromDetails);
      }),
    );
    client.setQueryData(JOBS_KEY, [listed], { updatedAt: Date.now() - 60_000 });
    const { result } = await renderHook(() => useJob('j1'), { wrapper });
    expect(result.current.data?.role).toBe('Staff Nurse');
    expect(result.current.isPending).toBe(false);
    expect(result.current.fetchStatus).toBe('fetching');
    gate.open();
    await waitFor(() => expect(result.current.data?.role).toBe('Staff Nurse (fresh)'));
    expect(backend.calls).toEqual(['GET /api/jobs/j1']);
  });

  it('a saved job (not in the main list) opens from the saved-jobs cache', async () => {
    installJobsBackend({ jobs: [savedOnly] });
    seedLists();
    const { result } = await renderHook(() => useJob('j2'), { wrapper });
    expect(result.current.data?.role).toBe('ICU Nurse');
  });

  it('fetches as before when no list holds the job', async () => {
    const backend = installJobsBackend({ jobs: [fromDetails] });
    const { result } = await renderHook(() => useJob('j1'), { wrapper });
    expect(result.current.isPending).toBe(true);
    await waitFor(() => expect(result.current.data?.role).toBe('Staff Nurse (fresh)'));
    expect(backend.calls).toEqual(['GET /api/jobs/j1']);
  });

  it('similar jobs start at once from the cached job (no waterfall behind /api/jobs/:id)', async () => {
    const backend = installJobsBackend({ jobs: [listed, makeJob({ id: 's1', category: 'Nurses' })] });
    seedLists();
    const { result } = await renderHook(
      () => {
        const job = useJob('j1');
        return useSimilarJobs(job.data);
      },
      { wrapper },
    );
    expect(result.current.fetchStatus).toBe('fetching');
    await waitFor(() => expect(result.current.data?.map((j) => j.id)).toEqual(['s1']));
    expect(backend.calls).toEqual(['GET /api/jobs?category=Nurses&excludeId=j1&limit=4']);
  });
});

describe('prefetch on press-in', () => {
  it('prefetchJob seeds the details entry from the list and skips the network while it is fresh', async () => {
    const backend = installJobsBackend({ jobs: [fromDetails] });
    seedLists();
    await prefetchJob(client, 'j1');
    expect(client.getQueryData(jobKey('j1'))).toMatchObject({ role: 'Staff Nurse' });
    expect(backend.calls).toEqual([]);
  });

  it('prefetchJob fetches a job that is in no list', async () => {
    const backend = installJobsBackend({ jobs: [fromDetails] });
    await prefetchJob(client, 'j1');
    expect(client.getQueryData(jobKey('j1'))).toMatchObject({ role: 'Staff Nurse (fresh)' });
    expect(backend.calls).toEqual(['GET /api/jobs/j1']);
  });

  it('a finger landing on a job card prefetches the job before the tap ends', async () => {
    const backend = installJobsBackend({ jobs: [fromDetails] });
    await render(<JobRow job={listed} saved={false} onToggleSave={jest.fn()} onOpen={jest.fn()} />, { wrapper });
    fireEvent(screen.getByTestId('job.card.j1'), 'touchStart');
    await waitFor(() => expect(client.getQueryData(jobKey('j1'))).toMatchObject({ role: 'Staff Nurse (fresh)' }));
    expect(backend.calls).toEqual(['GET /api/jobs/j1']);
  });
});
