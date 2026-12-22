/**
 * Profile views ("recruiters who saw you") for the candidate app.
 *
 * A recruiter leaves one CandidateProfileView row per candidate when the candidate appears in their search results
 * ('search'), when they open an application ('profile') and when they open or download the CV ('cv'). The same recruiter
 * seeing the same candidate the same way within 24 hours is counted once. Only recruiters are recorded: a candidate
 * reading their own data, an admin, or an anonymous request leaves nothing.
 *
 * Recording is fire-and-forget: it runs after the response is sent and a database problem is logged, never surfaced.
 * The candidate is shown counts and hospital/job context only (routes/candidateInsightsRoutes.ts); viewer identities stay
 * in this table.
 */
import logger from './logger';
import prisma from './prisma';
import type { AuthRequest } from '../middleware/auth';

export type ProfileViewKind = 'search' | 'profile' | 'cv';
export const PROFILE_VIEW_KINDS: readonly ProfileViewKind[] = ['search', 'profile', 'cv'];

/** The same viewer, candidate and kind within this window is one view. */
export const DEDUPE_WINDOW_MS = 24 * 60 * 60 * 1000;

type Viewer = NonNullable<AuthRequest['user']>;
export type ViewContext = { jobId?: string | null; hospitalId?: string | null };

/** Only recruiters leave a trace. (An admin impersonating a recruiter carries a recruiter token, so it counts.) */
export function isRecordedViewer(viewer: Viewer | undefined): viewer is Viewer {
  return !!viewer && viewer.role === 'RECRUITER';
}

/**
 * Writes the views and resolves to the number of rows written. One lookup (what this viewer already saw in the window),
 * one insert for the rest. Throws on a database error; use recordProfileViews from a route.
 */
export async function saveProfileViews(
  viewer: Viewer | undefined,
  candidateIds: readonly (string | null | undefined)[],
  kind: ProfileViewKind,
  ctx: ViewContext = {},
): Promise<number> {
  if (!isRecordedViewer(viewer)) return 0;
  const ids = [...new Set(candidateIds.filter((id): id is string => typeof id === 'string' && id.length > 0))];
  if (ids.length === 0) return 0;

  const seen = await prisma.candidateProfileView.findMany({
    where: {
      candidateId: { in: ids },
      viewerUserId: viewer.id,
      kind,
      createdAt: { gte: new Date(Date.now() - DEDUPE_WINDOW_MS) },
    },
    select: { candidateId: true },
    distinct: ['candidateId'],
  });
  const seenIds = new Set(seen.map((s) => s.candidateId));
  const fresh = ids.filter((id) => !seenIds.has(id));
  if (fresh.length === 0) return 0;

  const result = await prisma.candidateProfileView.createMany({
    data: fresh.map((candidateId) => ({
      candidateId,
      viewerUserId: viewer.id,
      viewerRole: viewer.role,
      hospitalId: ctx.hospitalId ?? viewer.hospitalId ?? null,
      jobId: ctx.jobId ?? null,
      kind,
    })),
  });
  return result.count;
}

/** Fire-and-forget: never throws and is not awaited by the route. A failure is a warning in the log, nothing more. */
export function recordProfileViews(
  viewer: Viewer | undefined,
  candidateIds: readonly (string | null | undefined)[],
  kind: ProfileViewKind,
  ctx: ViewContext = {},
): Promise<void> {
  return saveProfileViews(viewer, candidateIds, kind, ctx).then(
    () => undefined,
    (error: unknown) => {
      logger.warn('[profile-views] %s view not recorded: %s', kind, error instanceof Error ? error.message : String(error));
    },
  );
}
