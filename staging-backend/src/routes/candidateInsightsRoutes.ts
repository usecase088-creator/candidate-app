import { Router, Response } from 'express';
import logger from '../lib/logger';
import prisma from '../lib/prisma';
import { requireAuth, requireRole, AuthRequest } from '../middleware/auth';
import { formatApp, getHospitalValidity } from '../lib/helpers';
import { PROFILE_VIEW_KINDS, ProfileViewKind } from '../lib/profileViews';

const router = Router();

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DAYS = 7;
const MIN_DAYS = 1;
const MAX_DAYS = 90;
const RECENT_VIEWS = 10;
const TOP_HOSPITALS = 6;

/** ?days= as a whole number of days, 1..90; anything else is the default (7). */
export function parseDays(raw: unknown): number {
  const n = typeof raw === 'string' ? parseInt(raw, 10) : NaN;
  if (Number.isNaN(n)) return DEFAULT_DAYS;
  return Math.min(MAX_DAYS, Math.max(MIN_DAYS, n));
}

/** Match % buckets, same thresholds the app colours its match badge with. */
export function matchBucket(percent: number): 'high' | 'medium' | 'low' {
  if (percent >= 75) return 'high';
  if (percent >= 50) return 'medium';
  return 'low';
}

type ViewRow = { kind: string; createdAt: Date; viewerUserId: string; hospitalId: string | null; jobId: string | null };

// GET /api/candidates/me/insights?days=7
// Everything the home screen's "activity" cards need in one call: who looked at the profile (counts only, no names),
// how the window's applications match, and the hospitals with the most open jobs right now.
router.get('/me/insights', requireAuth, requireRole('CANDIDATE'), async (req: AuthRequest, res: Response) => {
  const candidateId = req.user!.candidateId;
  if (!candidateId) {
    res.status(404).json({ error: 'No candidate profile linked to your account' });
    return;
  }
  const days = parseDays(req.query.days);
  const now = Date.now();
  const since = new Date(now - days * DAY_MS);
  const previousSince = new Date(now - 2 * days * DAY_MS);

  try {
    const [viewRows, applications, jobGroups] = await Promise.all([
      prisma.candidateProfileView.findMany({
        where: { candidateId, createdAt: { gte: previousSince } },
        select: { kind: true, createdAt: true, viewerUserId: true, hospitalId: true, jobId: true },
        orderBy: { createdAt: 'desc' },
      }) as Promise<ViewRow[]>,
      prisma.application.findMany({
        where: { candidateId, appliedOn: { gte: since } },
        include: { candidate: true, job: true },
      }),
      // Open jobs per hospital, same public filter as GET /api/jobs (status, visibility, hospital not suspended/deleted);
      // expired plans are filtered below like the public feed does. A few extra groups cover the ones filtered out.
      prisma.job.groupBy({
        by: ['hospitalId'],
        where: {
          status: 'Active',
          OR: [{ visibilityEndsAt: null }, { visibilityEndsAt: { gt: new Date(now) } }],
          hospital: { isSuspended: false, deletedAt: null },
        },
        _count: { _all: true },
        orderBy: { _count: { hospitalId: 'desc' } },
        take: TOP_HOSPITALS * 2,
      }),
    ]);

    // ── Views ────────────────────────────────────────────────────────────────
    const current = viewRows.filter((v) => v.createdAt >= since);
    const previous = viewRows.filter((v) => v.createdAt < since);
    const byKind: Record<ProfileViewKind, number> = { search: 0, profile: 0, cv: 0 };
    for (const v of current) {
      if ((PROFILE_VIEW_KINDS as readonly string[]).includes(v.kind)) byKind[v.kind as ProfileViewKind] += 1;
    }
    const recentRows = current.slice(0, RECENT_VIEWS);

    const jobIds = [...new Set(recentRows.map((v) => v.jobId).filter((id): id is string => !!id))];
    const hospitalIds = [
      ...new Set([
        ...recentRows.map((v) => v.hospitalId).filter((id): id is string => !!id),
        ...jobGroups.map((g) => g.hospitalId),
      ]),
    ];
    const [jobs, hospitals] = await Promise.all([
      jobIds.length > 0
        ? prisma.job.findMany({ where: { id: { in: jobIds } }, select: { id: true, role: true, hospital: { select: { name: true } } } })
        : Promise.resolve([]),
      hospitalIds.length > 0 ? prisma.hospital.findMany({ where: { id: { in: hospitalIds } } }) : Promise.resolve([]),
    ]);
    const jobById = new Map(jobs.map((j) => [j.id, j]));
    const hospitalById = new Map(hospitals.map((h) => [h.id, h]));

    const recent = recentRows.map((v) => {
      const job = v.jobId ? jobById.get(v.jobId) : undefined;
      const hospitalName = job?.hospital?.name ?? (v.hospitalId ? hospitalById.get(v.hospitalId)?.name : undefined) ?? null;
      return { kind: v.kind, createdAt: v.createdAt, jobId: v.jobId, jobRole: job?.role ?? null, hospitalName };
    });

    // ── Applications in the window ───────────────────────────────────────────
    const matchBuckets = { high: 0, medium: 0, low: 0 };
    const byStatus: Record<string, number> = {};
    const scores: number[] = [];
    for (const app of applications) {
      byStatus[app.status] = (byStatus[app.status] ?? 0) + 1;
      const percent = formatApp(app).matchPercent;
      if (typeof percent === 'number') {
        scores.push(percent);
        matchBuckets[matchBucket(percent)] += 1;
      }
    }
    const matchAverage = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

    // ── Top hospitals ────────────────────────────────────────────────────────
    const topHospitals = jobGroups
      .map((g) => ({ hospital: hospitalById.get(g.hospitalId), openJobs: g._count._all }))
      .filter((x): x is { hospital: NonNullable<typeof x.hospital>; openJobs: number } => !!x.hospital && !getHospitalValidity(x.hospital).isLocked)
      .slice(0, TOP_HOSPITALS)
      .map(({ hospital, openJobs }) => ({ hospitalId: hospital.id, name: hospital.name, logoUrl: hospital.logoUrl ?? null, openJobs }));

    res.json({
      days,
      views: {
        total: current.length,
        previousTotal: previous.length,
        uniqueViewers: new Set(current.map((v) => v.viewerUserId)).size,
        byKind,
        recent,
      },
      applications: { applied: applications.length, matchAverage, matchBuckets, byStatus },
      topHospitals,
    });
  } catch (error) {
    logger.error(error);
    res.status(500).json({ error: 'Failed to load insights' });
  }
});

export default router;
