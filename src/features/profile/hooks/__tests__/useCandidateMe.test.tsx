// Performance audit 2026-12-25: Home's match profile and the Profile tab asked for /api/candidates/me under two keys,
// so every start fetched and parsed the candidate row twice. One key now; one request.
import { useFonts } from 'expo-font';
import { act, waitFor } from 'expo-router/testing-library';

import { TIER_2_DELAY_MS } from '@/features/auth/prefetchOnSignIn';
import { CANDIDATE_ME_KEY, MATCH_PROFILE_KEY, SAVED_JOBS_KEY } from '@/features/jobs/hooks/queryKeys';
import { appQueryClient } from '@/lib/queryClient';
import { installApplicationsBackend } from '@/test/msw/applications';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

it('the match profile and the candidate row are one cache entry', () => {
  expect(MATCH_PROFILE_KEY).toEqual(CANDIDATE_ME_KEY);
});

it('after sign-in only one request hits /api/candidates/me (Home, Profile tab and the prefetch share it)', async () => {
  const backend = installJobsBackend({ jobs: [makeJob({ id: 'j1' })] });
  installApplicationsBackend({ apps: [] });
  await startSignedIn('/', 'home.screen');
  await waitFor(() => expect(backend.calls).toContain('GET /api/candidates/me'));
  await waitFor(() => expect(appQueryClient.getQueryState(CANDIDATE_ME_KEY)?.status).toBe('success'));
  // Let every mounted tab (the four mount at start) and the sign-in prefetch settle.
  // renderRouter runs on fake timers: move past the tier-2 prefetch delay so every start-up request has gone out.
  await act(async () => {
    jest.advanceTimersByTime(TIER_2_DELAY_MS * 3);
  });
  await waitFor(() => expect(appQueryClient.getQueryState(SAVED_JOBS_KEY)?.status).toBe('success'));
  expect(backend.calls.filter((c) => c === 'GET /api/candidates/me')).toHaveLength(1);
}, 30_000);
