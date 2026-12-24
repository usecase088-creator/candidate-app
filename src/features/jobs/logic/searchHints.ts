// Client 2026-12-21 ("naukri app reference"): the suggestions the empty search field rotates through. Built from what
// the user did and what is actually posted, so every hint finds something: recent searches, then the most posted
// roles, a role in its busiest city, the specialties, then a fixed list when there is little data.
// Client-eye review 2026-12-25: a fixed hint is kept only when the app's own search finds a job for it (before, "ICU
// jobs in Mumbai" led to "No matches"), and the Home pill asks for hints short enough for its width (`maxChars`).
import type { Job } from '@/api/schemas/jobs';

import { applyFilters, DEFAULT_FILTERS } from './filter';

/** Shown when there is nothing better: common healthcare searches in India (each checked against the loaded jobs). */
export const STATIC_HINTS = ['Staff Nurse in Bengaluru', 'Cardiologist', 'ICU jobs in Mumbai', 'Radiology'] as const;
export const MAX_HINTS = 8;
const RECENT_COUNT = 3;
const ROLE_COUNT = 3;
const SPECIALTY_COUNT = 2;

/** "Try 'Cardiologist'": the one wording for every hint. */
export const hint = (text: string) => `Try '${text}'`;

export type HintOptions = {
  /** Longest hint (the whole "Try '...'" text) the pill can show on one line; longer ones are left out. */
  maxChars?: number;
};

/**
 * The Home pill: everything beside the hint text (hero side padding, the pill's own padding, the magnifier, the two
 * gaps and the round arrow; HomeScreen.styles) and the width of an average character of the 14-pt hint font.
 */
const PILL_CHROME = 2 * 16 + 16 + 8 + 18 + 2 * 12 + 36;
const CHAR_WIDTH = 7;
/** The hint text grows at most 1.5x (RotatingPlaceholder's maxFontSizeMultiplier). */
const HINT_MAX_FONT_SCALE = 1.5;

/** How many characters of a hint fit on one line of the Home search pill at this window width and font scale. */
export function hintMaxChars(width: number, fontScale: number): number {
  const scale = Math.min(Math.max(fontScale, 1), HINT_MAX_FONT_SCALE);
  return Math.floor((width - PILL_CHROME) / (CHAR_WIDTH * scale));
}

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

/** True when typing `text` into Search (no city, no filters) lists at least one job. */
const finds = (jobs: readonly Job[], text: string) =>
  applyFilters(jobs, { ...DEFAULT_FILTERS, query: text, city: '', category: null }).length > 0;

/**
 * @param jobs The loaded jobs; `undefined` while they are still loading (the fixed list is offered unchecked, so the
 * pill has something to show from the first frame).
 */
export function searchHints(
  recent: readonly string[],
  jobs: readonly Job[] | undefined,
  { maxChars }: HintOptions = {},
): string[] {
  const loaded = jobs ?? [];
  const roles = mostCommon(
    loaded.map((j) => j.role),
    ROLE_COUNT,
  );
  const topRole = roles[0];
  const topCity = topRole ? mostCommon(loaded.filter((j) => j.role === topRole).map((j) => j.city), 1)[0] : undefined;
  const fixed = jobs ? STATIC_HINTS.filter((s) => finds(jobs, s)) : [...STATIC_HINTS];
  const candidates = [
    ...recent.slice(0, RECENT_COUNT),
    ...roles,
    ...(topRole && topCity ? [`${topRole} in ${topCity}`] : []),
    ...mostCommon(
      loaded.map((j) => j.specialty),
      SPECIALTY_COUNT,
    ),
    ...fixed,
  ];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of candidates) {
    const t = c.trim();
    const k = t.toLowerCase();
    if (!t || seen.has(k)) continue;
    seen.add(k);
    const text = hint(t);
    if (maxChars !== undefined && text.length > maxChars) continue;
    out.push(text);
    if (out.length === MAX_HINTS) break;
  }
  return out;
}
