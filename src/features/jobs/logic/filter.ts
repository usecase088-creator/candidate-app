// Search, filters and sort for the job lists. The website fetches all jobs and filters on the device
// (../job/candidates/src/lib/jobSearch.ts, routes/index.tsx), so the app does the same: no paging, the server sends up to 50.
import type { Job } from '@/api/schemas/jobs';
import { expandPlaceAliases, samePlace, significantWords } from '../searchNormalize';
import { latestFirst } from './format';

export type SortKey = 'latest' | 'salary' | 'relevance';

export type Filters = {
  cities: string[];
  minExp: number;
  minSalary: number;
  types: string[];
  sort: SortKey;
};

export type FilterState = Filters & {
  query: string;
  city: string;
  /** Exact `job.category` (the recruiter's role type). */
  category: string | null;
};

export const DEFAULT_FILTERS: Filters = { cities: [], minExp: 0, minSalary: 0, types: [], sort: 'latest' };

export const JOB_TYPES = ['Full-time', 'Locum', 'Part-time', 'Contract'] as const;

export const SORT_LABELS: Record<SortKey, string> = {
  latest: 'Latest roles',
  salary: 'Salary high to low',
  relevance: 'Profile relevance',
};

/** Website slider ranges (components/jobs/FilterSidebar.tsx). */
export const EXP_RANGE = { min: 0, max: 15, step: 1 } as const;
export const SALARY_RANGE = { min: 0, max: 50, step: 2 } as const;

/** The one text the website searches in (lower-case). */
function searchHaystack(job: Job): string {
  return [
    job.role,
    job.specialty,
    job.hospital,
    job.location,
    job.city,
    job.category,
    job.type,
    job.tags.join(' '),
    job.description?.replace(/<[^>]+>/g, ' '),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/**
 * The website's match (lower-case `includes` of the whole text), widened (client 2026-12-21) so that any spelling of
 * a place counts: "Bangalore" finds "Bengaluru" in both fields (searchNormalize.ts).
 * `phrase`: the fallback for a query that is not one substring ("Staff Nurse in Kolkata"): every meaningful word must
 * appear somewhere, filler such as "in" and "jobs" is ignored. applyFilters uses it only when the exact match finds nothing.
 */
export function jobMatchesSearch(job: Job, query: string, city: string, phrase = false): boolean {
  const q = query.trim();
  const c = city.trim();

  if (c) {
    const loc = `${job.city ?? ''} ${job.location ?? ''}`.toLowerCase();
    if (!expandPlaceAliases(c).some((v) => loc.includes(v))) return false;
  }
  if (!q) return true;

  const hay = searchHaystack(job);
  const variants = expandPlaceAliases(q);
  if (variants.some((v) => hay.includes(v))) return true;
  if (!phrase) return false;
  return variants.some((v) => {
    const words = significantWords(v);
    return words.length > 0 && words.every((w) => hay.includes(w));
  });
}

export function applyFilters(jobs: readonly Job[], f: FilterState): Job[] {
  let list = jobs.filter((j) => jobMatchesSearch(j, f.query, f.city));
  // Website behaviour first; the word-by-word fallback only when the exact text finds nothing (client 2026-12-21).
  if (list.length === 0 && significantWords(f.query).length > 1) {
    list = jobs.filter((j) => jobMatchesSearch(j, f.query, f.city, true));
  }
  if (f.category) list = list.filter((j) => j.category === f.category);
  if (f.cities.length) list = list.filter((j) => f.cities.some((c) => samePlace(c, j.city)));
  list = list.filter((j) => (j.experienceMin ?? 0) >= f.minExp || (j.experienceMax ?? 0) >= f.minExp);
  list = list.filter((j) => j.salaryMax >= f.minSalary);
  if (f.types.length) list = list.filter((j) => f.types.includes(j.type));

  if (f.sort === 'salary') list.sort((a, b) => b.salaryMax - a.salaryMax);
  else if (f.sort === 'relevance') list.sort((a, b) => (b.matchPercent ?? 0) - (a.matchPercent ?? 0));
  // Newest postedOn first: the backend's postedDays is always 0, so sorting by it did nothing.
  else list.sort(latestFirst());
  return list;
}

const distinctSorted = (values: (string | null | undefined)[]) =>
  Array.from(new Set(values.filter((v): v is string => !!v))).sort();

export const citiesOf = (jobs: readonly Job[]) => distinctSorted(jobs.map((j) => j.city));

/** The categories rail is built from the real values (finding 1 in PHASE-2.md). */
export const categoriesOf = (jobs: readonly Job[]) => distinctSorted(jobs.map((j) => j.category));

export function activeFilterCount(f: Filters): number {
  return (
    f.cities.length +
    f.types.length +
    (f.minExp > 0 ? 1 : 0) +
    (f.minSalary > 0 ? 1 : 0) +
    (f.sort !== 'latest' ? 1 : 0)
  );
}

/** The role and city picked in the first-time setup (D36 item 8): starting points, not a search. */
export type SearchDefaults = { category: string | null; city: string } | null | undefined;

/**
 * D36 item 4: Search opens ready to type (recent searches, popular roles) until there is something to search for.
 * Anything typed, a category, or a filter / sort that is not the default counts: after applying, the app returns to
 * Search with these kept (item 7), so the user lands on their results, not on an empty page.
 * Review 2026-12-20: the first-time setup puts its role and city in the same fields. While they still equal those
 * picks they are defaults, not a search, so Search still opens ready to type (the city waits in its field).
 */
export function hasActiveSearch(f: FilterState, defaults?: SearchDefaults): boolean {
  const same = (a: string | null, b: string | null | undefined) =>
    (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
  const city = !!f.city.trim() && !(defaults?.city && same(f.city, defaults.city));
  const category = f.category != null && !(defaults?.category && same(f.category, defaults.category));
  return !!f.query.trim() || city || category || activeFilterCount(f) > 0;
}

export type ActiveFilterChip =
  | { id: `city.${string}`; kind: 'city'; value: string; label: string }
  | { id: `type.${string}`; kind: 'type'; value: string; label: string }
  | { id: 'exp' | 'salary' | 'sort'; kind: 'exp' | 'salary' | 'sort'; label: string };

/**
 * The website's "Active filters" chips, in its order: cities, job types, "N+ yrs", "₹N+ LPA", then the sort (the
 * website prints the raw key, e.g. "salary"; the app uses the sort's own label). One chip per counted filter.
 */
export function activeFilterChips(f: Filters): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [
    ...f.cities.map((c) => ({ id: `city.${c}` as const, kind: 'city' as const, value: c, label: c })),
    ...f.types.map((t) => ({ id: `type.${t}` as const, kind: 'type' as const, value: t, label: t })),
  ];
  if (f.minExp > 0) chips.push({ id: 'exp', kind: 'exp', label: `${f.minExp}+ yrs` });
  if (f.minSalary > 0) chips.push({ id: 'salary', kind: 'salary', label: `₹${f.minSalary}+ LPA` });
  if (f.sort !== 'latest') chips.push({ id: 'sort', kind: 'sort', label: SORT_LABELS[f.sort] });
  return chips;
}

/** The filters with one chip's filter removed (back to its default). */
export function withoutFilter<F extends Filters>(f: F, chip: ActiveFilterChip): F {
  switch (chip.kind) {
    case 'city':
      return { ...f, cities: f.cities.filter((c) => c !== chip.value) };
    case 'type':
      return { ...f, types: f.types.filter((t) => t !== chip.value) };
    case 'exp':
      return { ...f, minExp: DEFAULT_FILTERS.minExp };
    case 'salary':
      return { ...f, minSalary: DEFAULT_FILTERS.minSalary };
    case 'sort':
      return { ...f, sort: DEFAULT_FILTERS.sort };
  }
}
