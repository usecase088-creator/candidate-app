// Pure helpers for the Home hero and rails (client 2026-12-21): popular searches and the top hospitals, both worked
// out from the jobs already loaded, so they cost no extra request.
import type { Job } from '@/api/schemas/jobs';

/** The roles with the most open jobs, in order; ties keep the order the jobs came in. */
export function popularRoles(jobs: readonly Job[], limit = 3): string[] {
  const counts = new Map<string, number>();
  for (const j of jobs) {
    const role = j.role.trim();
    if (role) counts.set(role, (counts.get(role) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([role]) => role);
}

export type TopHospital = {
  id: string;
  name: string;
  logoUrl: string | null;
  verified: boolean;
  openJobs: number;
};

/**
 * Hospitals by open roles, most first. Empty unless there is something to compare (client-eye review 2026-12-25: two
 * hospitals with "1 open role" each read as filler): three or more hospitals, or one with at least two open roles.
 */
export function topHospitals(jobs: readonly Job[], limit = 6): TopHospital[] {
  const byId = new Map<string, TopHospital>();
  for (const j of jobs) {
    const id = j.hospitalId || j.hospital;
    const seen = byId.get(id);
    if (seen) {
      seen.openJobs += 1;
      seen.logoUrl = seen.logoUrl ?? j.hospitalLogoUrl ?? null;
      seen.verified = seen.verified || Boolean(j.hospitalVerified);
    } else {
      byId.set(id, {
        id,
        name: j.hospital,
        logoUrl: j.hospitalLogoUrl ?? null,
        verified: Boolean(j.hospitalVerified),
        openJobs: 1,
      });
    }
  }
  const all = [...byId.values()];
  const worthShowing = all.length >= 3 || (all.length === 2 && all.some((h) => h.openJobs >= 2));
  if (!worthShowing) return [];
  return all.sort((a, b) => b.openJobs - a.openJobs).slice(0, limit);
}
