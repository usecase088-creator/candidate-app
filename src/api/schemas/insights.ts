// GET /api/candidates/me/insights?days=7 (backend feat/profile-views, client 2026-12-21): how often recruiters found
// the candidate, how the recent applies matched, and the hospitals with the most open roles. A backend without the
// endpoint answers 404; the app hides the row then.
import { z } from 'zod';

const count = z.number().nullish().transform((v) => v ?? 0);

export const InsightsSchema = z
  .object({
    days: z.number().default(7),
    views: z
      .object({
        total: count,
        previousTotal: count,
        uniqueViewers: count,
        byKind: z
          .object({ search: count, profile: count, cv: count })
          .loose()
          .nullish()
          .transform((v) => v ?? { search: 0, profile: 0, cv: 0 }),
        recent: z
          .array(
            z
              .object({
                kind: z.string(),
                createdAt: z.string(),
                jobId: z.string().nullish(),
                jobRole: z.string().nullish(),
                hospitalName: z.string().nullish(),
              })
              .loose(),
          )
          .nullish()
          .transform((v) => v ?? []),
      })
      .loose(),
    applications: z
      .object({
        applied: count,
        /** Average match of the applies in the window; null when there were none. */
        matchAverage: z.number().nullish(),
        matchBuckets: z
          .object({ high: count, medium: count, low: count })
          .loose()
          .nullish()
          .transform((v) => v ?? { high: 0, medium: 0, low: 0 }),
        byStatus: z.record(z.string(), z.number()).nullish().transform((v) => v ?? {}),
      })
      .loose(),
    topHospitals: z
      .array(
        z
          .object({
            hospitalId: z.string(),
            name: z.string(),
            logoUrl: z.string().nullish(),
            openJobs: count,
          })
          .loose(),
      )
      .nullish()
      .transform((v) => v ?? []),
  })
  .loose();

export type Insights = z.infer<typeof InsightsSchema>;
