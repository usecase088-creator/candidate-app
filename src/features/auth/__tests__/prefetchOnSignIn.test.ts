// Client 2026-12-21 ("1 sec delay" between tabs): the other tabs' data is fetched as soon as the user is signed in
// (restored session or a fresh sign-in), so a tab switch shows the list at once instead of a skeleton.
// Performance audit 2026-12-25: two tiers (what Home needs now; the rest after the first interactions settle), and the
// jobs list is requested the moment the stored session is known, before Home mounts.
import { QueryClient } from '@tanstack/react-query';
import { waitFor } from '@testing-library/react-native';
import { http, HttpResponse } from 'msw';

import { api } from '@/api/client';
import { APPLICATIONS_KEY } from '@/features/applications/hooks/queryKeys';
import { resetSessionForTests, useSession } from '@/features/auth/sessionStore';
import { INSIGHTS_KEY } from '@/features/jobs/insightsApi';
import { CANDIDATE_ME_KEY, JOBS_KEY, SAVED_JOBS_KEY } from '@/features/jobs/hooks/queryKeys';
import { NOTIFICATIONS_KEY } from '@/features/notifications/hooks/useNotifications';
import { candidateUser } from '@/test/fixtures/auth';
import { API } from '@/test/msw/handlers';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';

import { startTabPrefetch, TAB_PREFETCHES, TIER_2_DELAY_MS, TIER_2_PREFETCHES } from '../prefetchOnSignIn';

const signedIn = () => useSession.setState({ status: 'signedIn', user: candidateUser } as never);
const signedOut = () => useSession.setState({ status: 'signedOut' } as never);

let client: QueryClient;
let stop: () => void = () => undefined;

beforeEach(() => {
  resetSessionForTests();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  stop();
  client.clear();
  jest.useRealTimers();
});

const loaded = (key: readonly unknown[]) => client.getQueryState(key)?.status === 'success';
const requested = (key: readonly unknown[]) => client.getQueryState(key) !== undefined;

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

it('a guest gets none of the account lists: only the public jobs list', async () => {
  const backend = installJobsBackend();
  stop = startTabPrefetch(client);
  signedOut();
  await waitFor(() => expect(loaded(JOBS_KEY)).toBe(true));
  await new Promise((r) => setTimeout(r, 50));
  expect(backend.calls).toEqual(['GET /api/jobs']);
  expect(client.getQueryCache().getAll().map((q) => q.queryKey)).toEqual([JOBS_KEY]);
});

it('uses the same keys as the screens, so nothing is fetched twice', () => {
  expect(TAB_PREFETCHES.map((p) => p.queryKey)).toEqual([JOBS_KEY, CANDIDATE_ME_KEY, APPLICATIONS_KEY]);
  expect(TIER_2_PREFETCHES.map((p) => p.queryKey)).toEqual([SAVED_JOBS_KEY, NOTIFICATIONS_KEY, INSIGHTS_KEY]);
});

describe('tiers', () => {
  it('tier 1 (what Home shows first) goes out at once; tier 2 only after the interactions settle plus the delay', () => {
    jest.useFakeTimers();
    installJobsBackend();
    stop = startTabPrefetch(client);
    signedIn();
    expect(requested(JOBS_KEY)).toBe(true);
    expect(requested(CANDIDATE_ME_KEY)).toBe(true);
    expect(requested(APPLICATIONS_KEY)).toBe(true);
    expect(requested(SAVED_JOBS_KEY)).toBe(false);
    expect(requested(NOTIFICATIONS_KEY)).toBe(false);
    expect(requested(INSIGHTS_KEY)).toBe(false);
    // The idle callback (a timer tick in Jest) comes first; the delay runs after that.
    jest.advanceTimersByTime(TIER_2_DELAY_MS - 1);
    expect(requested(SAVED_JOBS_KEY)).toBe(false);
    jest.advanceTimersByTime(TIER_2_DELAY_MS + 50);
    expect(requested(SAVED_JOBS_KEY)).toBe(true);
    expect(requested(NOTIFICATIONS_KEY)).toBe(true);
    expect(requested(INSIGHTS_KEY)).toBe(true);
  });

  it('a sign-out before tier 2 is due cancels it', () => {
    jest.useFakeTimers();
    installJobsBackend();
    stop = startTabPrefetch(client);
    signedIn();
    jest.advanceTimersByTime(100);
    signedOut();
    client.clear(); // the root layout clears the cache on sign-out
    jest.advanceTimersByTime(TIER_2_DELAY_MS * 3);
    expect(requested(SAVED_JOBS_KEY)).toBe(false);
    expect(requested(NOTIFICATIONS_KEY)).toBe(false);
  });

  it('stop() cancels a pending tier 2 too', () => {
    jest.useFakeTimers();
    installJobsBackend();
    stop = startTabPrefetch(client);
    signedIn();
    stop();
    stop = () => undefined;
    jest.advanceTimersByTime(TIER_2_DELAY_MS * 3);
    expect(requested(SAVED_JOBS_KEY)).toBe(false);
  });
});

describe('jobs list on start', () => {
  it('is requested the moment the stored session is known (before any screen mounts), with the token when signed in', async () => {
    const seen: (string | null)[] = [];
    installJobsBackend(); // the other tier-1 endpoints
    server.use(
      http.get(`${API}/api/jobs`, ({ request }) => {
        seen.push(request.headers.get('authorization'));
        return HttpResponse.json([]);
      }),
    );
    stop = startTabPrefetch(client);
    expect(requested(JOBS_KEY)).toBe(false);
    // restore() sets the client token before the status changes; the subscriber runs inside setState, so the request
    // is issued before React re-renders (before Home mounts).
    api.setAuthToken('stored-token');
    signedIn();
    expect(client.getQueryState(JOBS_KEY)?.fetchStatus).toBe('fetching');
    await waitFor(() => expect(loaded(JOBS_KEY)).toBe(true));
    expect(seen).toEqual(['Bearer stored-token']);
  });

  it('a guest start requests it without a token', async () => {
    const seen: (string | null)[] = [];
    installJobsBackend(); // the other tier-1 endpoints
    server.use(
      http.get(`${API}/api/jobs`, ({ request }) => {
        seen.push(request.headers.get('authorization'));
        return HttpResponse.json([]);
      }),
    );
    stop = startTabPrefetch(client);
    signedOut();
    expect(client.getQueryState(JOBS_KEY)?.fetchStatus).toBe('fetching');
    await waitFor(() => expect(loaded(JOBS_KEY)).toBe(true));
    expect(seen).toEqual([null]);
  });
});
