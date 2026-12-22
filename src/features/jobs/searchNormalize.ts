// Client 2026-12-21: "if person is typing Bangalore but actually it's Bengaluru then also it should come - means most
// perfect or close match to it". Search runs on the device over the loaded jobs (logic/filter.ts), so this is pure
// text work: (1) Indian places with two spellings count as one; (2) when a search finds nothing, the nearest known
// role, specialty or place within a small edit distance is offered instead.
import type { Job } from '@/api/schemas/jobs';
import {
  DENTIST_SPECIALTIES,
  DOCTOR_SPECIALTIES,
  INDIAN_STATES,
  OTHER_SPECIALTIES,
} from '@/features/profile/builder/options';

/**
 * Places with more than one spelling in use. The current official name comes first; the rest are the older or
 * colloquial names people still type. Secunderabad is listed with Hyderabad as one job market (client request).
 */
export const PLACE_ALIASES: readonly (readonly string[])[] = [
  ['Bengaluru', 'Bangalore'],
  ['Mumbai', 'Bombay'],
  ['Kolkata', 'Calcutta'],
  ['Chennai', 'Madras'],
  ['Gurugram', 'Gurgaon'],
  ['Kochi', 'Cochin'],
  ['Thiruvananthapuram', 'Trivandrum'],
  ['Mysuru', 'Mysore'],
  ['Pune', 'Poona'],
  ['Vadodara', 'Baroda'],
  ['Visakhapatnam', 'Vizag'],
  ['Mangaluru', 'Mangalore'],
  ['Belagavi', 'Belgaum'],
  ['Hubballi', 'Hubli'],
  ['Puducherry', 'Pondicherry'],
  ['Odisha', 'Orissa'],
  ['New Delhi', 'Delhi', 'Delhi (NCT)'],
  ['Noida'],
  ['Ahmedabad', 'Amdavad'],
  ['Shimla', 'Simla'],
  ['Prayagraj', 'Allahabad'],
  ['Varanasi', 'Benares', 'Banaras'],
  ['Tiruchirappalli', 'Trichy'],
  ['Vellore'],
  ['Hyderabad', 'Secunderabad'],
];

/** Filler people type around what they look for: never searched for on its own, never "corrected". */
const FILLER = new Set([
  'a', 'an', 'the', 'in', 'at', 'for', 'of', 'and', 'or', 'to', 'with', 'near', 'me', 'my',
  'job', 'jobs', 'vacancy', 'vacancies', 'opening', 'openings', 'hiring', 'post', 'posts',
]);

/** Variants of one text are capped so a long query with several place names cannot explode. */
const MAX_VARIANTS = 16;

const tidy = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** `alias` as whole words (no letter or digit on either side), case-insensitive. */
const wholeWords = (alias: string) => new RegExp(`(?<![a-z0-9])${escapeRegExp(alias.toLowerCase())}(?![a-z0-9])`, 'g');

/** Lower-cased spelling -> its group, in the table's order. */
const GROUP_BY_SPELLING = new Map<string, readonly string[]>();
for (const group of PLACE_ALIASES) for (const spelling of group) GROUP_BY_SPELLING.set(spelling.toLowerCase(), group);

/** Every spelling of a place, lower-case, the typed one first. An unknown name is its own only spelling. */
export function placeVariants(name: string): string[] {
  const typed = tidy(name);
  const group = GROUP_BY_SPELLING.get(typed);
  if (!group) return [typed];
  return [typed, ...group.map((s) => s.toLowerCase()).filter((s) => s !== typed)];
}

/** Same place under any spelling ("Bangalore" = "Bengaluru"), ignoring case and spaces. */
export function samePlace(a: string, b: string | null | undefined): boolean {
  if (b == null) return false;
  const x = tidy(a);
  const y = tidy(b);
  if (x === y) return true;
  const group = GROUP_BY_SPELLING.get(x);
  return !!group && group.some((s) => s.toLowerCase() === y);
}

/**
 * The text, lower-case, followed by the same text with each other spelling of any place it names swapped in
 * ("icu jobs in bangalore" -> + "icu jobs in bengaluru"). Whole words only: "Bangalorean" is left alone.
 */
export function expandPlaceAliases(text: string): string[] {
  // The filter asks the same question once per job on every keystroke: answer the last one from memory.
  if (lastExpanded && lastExpanded.text === text) return lastExpanded.variants;
  const variants = computeVariants(text);
  lastExpanded = { text, variants };
  return variants;
}

let lastExpanded: { text: string; variants: string[] } | null = null;

function computeVariants(text: string): string[] {
  const variants = [tidy(text)];
  for (const group of PLACE_ALIASES) {
    const byLength = [...group].sort((a, b) => b.length - a.length);
    for (const v of [...variants]) {
      const hit = byLength.find((alias) => wholeWords(alias).test(v));
      if (!hit) continue;
      for (const other of group) {
        if (other === hit) continue;
        const swapped = v.replace(wholeWords(hit), other.toLowerCase());
        if (!variants.includes(swapped) && variants.length < MAX_VARIANTS) variants.push(swapped);
      }
    }
  }
  return variants;
}

/**
 * Damerau-Levenshtein distance (optimal string alignment): one insert, delete, replace or swap of two neighbouring
 * letters costs 1. Case does not count.
 */
export function editDistance(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;
  // d[i][j] = distance between the first i letters of s and the first j letters of t.
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => {
    const row = new Array<number>(n + 1).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

/** How many typos a word may have and still count: 2 for words of 5 letters or more, 1 for shorter ones. */
export const maxTypos = (word: string) => (word.length >= 5 ? 2 : 1);

/** Only words this long are ever corrected: a 1- or 2-letter word is too short to tell a typo from a different word. */
const MIN_CORRECTABLE = 3;

/**
 * The known term nearest to `word` within its typo allowance, or null when the word is already known (any case),
 * empty, or nothing is near enough. Ties: the candidate closest in length, then alphabetical.
 */
export function closestTerm(word: string, vocabulary: Iterable<string>): string | null {
  const w = word.trim().toLowerCase();
  if (!w) return null;
  const allowed = maxTypos(w);
  let best: { term: string; distance: number } | null = null;
  for (const term of vocabulary) {
    const t = term.toLowerCase();
    if (t === w) return null;
    // Cheap bound before the full distance: lengths further apart than the allowance cannot be close enough.
    if (Math.abs(t.length - w.length) > allowed) continue;
    const distance = editDistance(w, t);
    if (distance > allowed) continue;
    if (
      !best ||
      distance < best.distance ||
      (distance === best.distance &&
        (Math.abs(t.length - w.length) < Math.abs(best.term.length - w.length) ||
          (Math.abs(t.length - w.length) === Math.abs(best.term.length - w.length) &&
            term.localeCompare(best.term) < 0)))
    ) {
      best = { term, distance };
    }
  }
  return best?.term ?? null;
}

const isNumber = (word: string) => /^\d+$/.test(word);

/**
 * `text` with each misspelt word replaced by its nearest known term (in the term's own casing); the other words stay
 * as typed. Null when no word changes. Filler ("in", "jobs"), numbers and words under 3 letters are never touched.
 */
export function correctText(text: string, vocabulary: Iterable<string>): string | null {
  const vocab = Array.isArray(vocabulary) ? vocabulary : [...vocabulary];
  const words = text.trim().split(/\s+/).filter(Boolean);
  let changed = false;
  const out = words.map((word) => {
    const bare = word.replace(/[^\p{L}\p{N}]/gu, '');
    if (bare.length < MIN_CORRECTABLE || isNumber(bare) || FILLER.has(bare.toLowerCase())) return word;
    const fixed = closestTerm(bare, vocab);
    if (!fixed) return word;
    changed = true;
    return word.replace(bare, fixed);
  });
  return changed ? out.join(' ') : null;
}

/** The words that carry meaning in a search, lower-case: filler such as "in", "jobs", "near me" is dropped. */
export function significantWords(text: string): string[] {
  return tidy(text)
    .split(/[\s,]+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter((w) => w && !FILLER.has(w));
}

export type SearchVocabulary = {
  /** Everything a role search may be corrected to: roles, specialties, categories and places. */
  terms: string[];
  /** What a city search may be corrected to: cities, states and every place spelling. */
  places: string[];
};

const STATIC_TERMS = [...DOCTOR_SPECIALTIES, ...DENTIST_SPECIALTIES, ...OTHER_SPECIALTIES];
const STATIC_PLACES = [...PLACE_ALIASES.flat(), ...INDIAN_STATES];

/** Words of a phrase, in their own casing, without connectives and punctuation. */
function wordsOf(phrases: readonly (string | null | undefined)[]): string[] {
  const out: string[] = [];
  for (const phrase of phrases) {
    if (!phrase) continue;
    for (const raw of phrase.split(/[\s,/()&-]+/)) {
      const w = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      if (w.length >= 2 && !isNumber(w) && !FILLER.has(w.toLowerCase())) out.push(w);
    }
  }
  return out;
}

function uniqueWords(words: readonly string[]): string[] {
  const seen = new Set<string>();
  return words.filter((w) => {
    const k = w.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

type VocabularyJob = Pick<Job, 'role' | 'specialty' | 'city' | 'location' | 'category'>;

/** The words a search can be corrected to: the loaded jobs' fields plus the profile builder's lists. */
export function searchVocabulary(jobs: readonly VocabularyJob[]): SearchVocabulary {
  const placeWords = wordsOf([...jobs.flatMap((j) => [j.city, j.location]), ...STATIC_PLACES]);
  const roleWords = wordsOf([...jobs.flatMap((j) => [j.role, j.specialty, j.category]), ...STATIC_TERMS]);
  return {
    terms: uniqueWords([...roleWords, ...placeWords]),
    places: uniqueWords(placeWords),
  };
}

/**
 * After a search found nothing: the same search with its typos fixed, or null when there is nothing to fix. The role
 * text is corrected against roles, specialties and places; the city text against places only.
 */
export function suggestCorrection(
  query: string,
  city: string,
  jobs: readonly VocabularyJob[],
): { query: string; city: string } | null {
  const vocabulary = searchVocabulary(jobs);
  const fixedQuery = correctText(query, vocabulary.terms);
  const fixedCity = correctText(city, vocabulary.places);
  if (fixedQuery == null && fixedCity == null) return null;
  return { query: fixedQuery ?? query, city: fixedCity ?? city };
}
