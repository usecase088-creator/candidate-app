// Client 2026-12-21 ("naukri app reference"): the suggestions the empty search field rotates through. Built from what
// the user did and what is actually posted, so every hint finds something: recent searches, then the most posted
// roles, a role in its busiest city, the specialties, then a fixed list when there is little data.
import type { Job } from '@/api/schemas/jobs';

/** Shown when there is nothing better: common healthcare searches in India. */
export const STATIC_HINTS = ['Staff Nurse in Bengaluru', 'Cardiologist', 'ICU jobs in Mumbai', 'Radiology'] as const;
export const MAX_HINTS = 8;
const RECENT_COUNT = 3;
const ROLE_COUNT = 3;
const SPECIALTY_COUNT = 2;

/** "Try 'Cardiologist'": the one wording for every hint. */
export const hint = (text: string) => `Try '${text}'`;

type HintJob = Pick<Job, 'role' | 'specialty' | 'city'>;

/** Most frequent first, ties in alphabetical order. */
function mostCommon(values: readonly (string | null | undefined)[], count: number): string[] {
  const tally = new Map<string, number>();
  for (const v of values) {
    const t = v?.trim();
    if (t) tally.set(t, (tally.get(t) ?? 0) + 1);
  }
  return [...tally.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, count)
    .map(([v]) => v);
}

export function searchHints(recent: readonly string[], jobs: readonly HintJob[]): string[] {
  const roles = mostCommon(
    jobs.map((j) => j.role),
    ROLE_COUNT,
  );
  const topRole = roles[0];
  const topCity = topRole ? mostCommon(jobs.filter((j) => j.role === topRole).map((j) => j.city), 1)[0] : undefined;
  const candidates = [
    ...recent.slice(0, RECENT_COUNT),
    ...roles,
    ...(topRole && topCity ? [`${topRole} in ${topCity}`] : []),
    ...mostCommon(
      jobs.map((j) => j.specialty),
      SPECIALTY_COUNT,
    ),
    ...STATIC_HINTS,
  ];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of candidates) {
    const t = c.trim();
    const k = t.toLowerCase();
    if (!t || seen.has(k)) continue;
    seen.add(k);
    out.push(hint(t));
    if (out.length === MAX_HINTS) break;
  }
  return out;
}
