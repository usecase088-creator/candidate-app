// Client 2026-12-21 ("1 sec delay" between tabs): the other tabs' data is fetched as soon as the user is signed in
// (restored session or a fresh sign-in), so a tab switch shows the list at once instead of a skeleton.
import { QueryClient } from '@tanstack/react-query';
import { waitFor } from '@testing-library/react-native';

import { APPLICATIONS_KEY } from '@/features/applications/hooks/queryKeys';
import { resetSessionForTests, useSession } from '@/features/auth/sessionStore';
import { SAVED_JOBS_KEY } from '@/features/jobs/hooks/queryKeys';
import { CANDIDATE_ME_KEY } from '@/features/profile/hooks/useCandidateMe';
import { candidateUser } from '@/test/fixtures/auth';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';

import { startTabPrefetch, TAB_PREFETCHES } from '../prefetchOnSignIn';

const signedIn = () => useSession.setState({ status: 'signedIn', user: candidateUser } as never);

let client: QueryClient;
let stop: () => void = () => undefined;

beforeEach(() => {
  resetSessionForTests();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  stop();
  client.clear();
});

const loaded = (key: readonly unknown[]) => client.getQueryState(key)?.status === 'success';

it('prefetches applications, saved jobs and the profile when the session becomes signed in', async () => {
  const backend = installJobsBackend({ saved: [{ savedAt: '2026-12-01T09:00:00.000Z', job: makeJob({ id: 's1' }) }] });
  stop = startTabPrefetch(client);
  expect(backend.calls).toEqual([]);
  signedIn();
  await waitFor(() => expect(loaded(APPLICATIONS_KEY)).toBe(true));
  await waitFor(() => expect(loaded(SAVED_JOBS_KEY)).toBe(true));
  await waitFor(() => expect(loaded(CANDIDATE_ME_KEY)).toBe(true));
  expect(backend.calls).toEqual(expect.arrayContaining(['GET /api/saved-jobs', 'GET /api/candidates/me']));
});

it('prefetches at once when the session is already signed in (restore finished first)', async () => {
  installJobsBackend();
  signedIn();
  stop = startTabPrefetch(client);
  await waitFor(() => expect(loaded(APPLICATIONS_KEY)).toBe(true));
});

it('a guest gets nothing: these lists need an account', async () => {
  const backend = installJobsBackend();
  stop = startTabPrefetch(client);
  useSession.setState({ status: 'signedOut' } as never);
  await new Promise((r) => setTimeout(r, 50));
  expect(backend.calls).toEqual([]);
  expect(client.getQueryCache().getAll()).toHaveLength(0);
});

it('uses the same keys as the screens, so nothing is fetched twice', () => {
  expect(TAB_PREFETCHES.map((p) => p.queryKey)).toEqual([APPLICATIONS_KEY, SAVED_JOBS_KEY, CANDIDATE_ME_KEY]);
});
