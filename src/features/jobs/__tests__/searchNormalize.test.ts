// Client 2026-12-21: "if person is typing Bangalore but actually it's Bengaluru then also it should come - means most
// perfect or close match to it". Pure functions: place aliases, typo tolerance and the vocabulary they run against.
import type { Job } from '@/api/schemas/jobs';
import { publicJob } from '@/test/fixtures/jobs';

import {
  closestTerm,
  correctText,
  editDistance,
  expandPlaceAliases,
  maxTypos,
  PLACE_ALIASES,
  placeVariants,
  samePlace,
  searchVocabulary,
  significantWords,
  suggestCorrection,
} from '../searchNormalize';

const job = (over: Partial<Job>): Job => ({
  ...(publicJob as unknown as Job),
  tags: [],
  responsibilities: [],
  requirements: [],
  perks: [],
  postedDays: 0,
  ...over,
});
const nurse = job({ id: 'n', role: 'Staff Nurse', specialty: 'Nursing', city: 'Kolkata', location: 'Kolkata, West Bengal' });
const doctor = job({
  id: 'd',
  role: 'Cardiologist',
  specialty: 'Cardiology',
  city: 'Bengaluru',
  location: 'Bengaluru, Karnataka',
  category: 'Doctors',
});
const tech = job({ id: 't', role: 'Lab Technician', specialty: 'Pathology', city: 'Pune', location: 'Pune, Maharashtra' });
const jobs = [nurse, doctor, tech];

describe('place aliases', () => {
  it('lists every pair the client named, canonical (current) spelling first', () => {
    const canonical = PLACE_ALIASES.map((g) => g[0]);
    for (const c of [
      'Bengaluru', 'Mumbai', 'Kolkata', 'Chennai', 'Gurugram', 'Kochi', 'Thiruvananthapuram', 'Mysuru', 'Pune',
      'Vadodara', 'Visakhapatnam', 'Mangaluru', 'Belagavi', 'Hubballi', 'Puducherry', 'Odisha', 'New Delhi', 'Noida',
      'Ahmedabad', 'Shimla', 'Prayagraj', 'Varanasi', 'Tiruchirappalli', 'Vellore', 'Hyderabad',
    ])
      expect(canonical).toContain(c);
    for (const old of [
      'Bangalore', 'Bombay', 'Calcutta', 'Madras', 'Gurgaon', 'Cochin', 'Trivandrum', 'Mysore', 'Poona', 'Baroda',
      'Vizag', 'Mangalore', 'Belgaum', 'Hubli', 'Pondicherry', 'Orissa', 'Delhi', 'Amdavad', 'Simla', 'Allahabad',
      'Benares', 'Trichy', 'Secunderabad',
    ])
      expect(PLACE_ALIASES.flat()).toContain(old);
  });

  it('no spelling appears in two groups', () => {
    const all = PLACE_ALIASES.flat().map((s) => s.toLowerCase());
    expect(new Set(all).size).toBe(all.length);
  });

  it('placeVariants: every spelling of a place, lower-case, the typed one first; unknown names stay as typed', () => {
    expect(placeVariants('Bangalore')).toEqual(['bangalore', 'bengaluru']);
    expect(placeVariants('  BENGALURU ')).toEqual(['bengaluru', 'bangalore']);
    expect(placeVariants('Varanasi')).toEqual(['varanasi', 'benares', 'banaras']);
    expect(placeVariants('Kanpur')).toEqual(['kanpur']);
    expect(placeVariants('')).toEqual(['']);
  });

  it('samePlace: case, spaces and old names do not matter', () => {
    expect(samePlace('Bangalore', 'Bengaluru')).toBe(true);
    expect(samePlace(' bengaluru', 'BENGALURU ')).toBe(true);
    expect(samePlace('Delhi', 'New Delhi')).toBe(true);
    expect(samePlace('Secunderabad', 'Hyderabad')).toBe(true);
    expect(samePlace('Pune', 'Mumbai')).toBe(false);
    expect(samePlace('Kanpur', 'Kanpur')).toBe(true);
    expect(samePlace('Kanpur', null)).toBe(false);
    expect(samePlace('Kanpur', undefined)).toBe(false);
  });

  it('expandPlaceAliases: the typed text first, then the text with each other spelling swapped in (whole words only)', () => {
    expect(expandPlaceAliases('ICU jobs in Bangalore')).toEqual(['icu jobs in bangalore', 'icu jobs in bengaluru']);
    expect(expandPlaceAliases('Bengaluru')).toEqual(['bengaluru', 'bangalore']);
    // Two places in one text: every combination.
    expect(expandPlaceAliases('bombay or madras')).toEqual([
      'bombay or madras',
      'mumbai or madras',
      'bombay or chennai',
      'mumbai or chennai',
    ]);
    // "Bangalorean" is not the city; nothing to swap.
    expect(expandPlaceAliases('bangalorean')).toEqual(['bangalorean']);
    expect(expandPlaceAliases('nurse')).toEqual(['nurse']);
    expect(expandPlaceAliases('  ')).toEqual(['']);
  });
});

describe('typo tolerance', () => {
  it('editDistance: Damerau-Levenshtein (insert, delete, replace, swap of neighbours each cost 1)', () => {
    expect(editDistance('', '')).toBe(0);
    expect(editDistance('abc', '')).toBe(3);
    expect(editDistance('cardiology', 'cardiology')).toBe(0);
    expect(editDistance('cardiolgy', 'cardiology')).toBe(1); // missing letter
    expect(editDistance('cardioloogy', 'cardiology')).toBe(1); // extra letter
    expect(editDistance('cardiolagy', 'cardiology')).toBe(1); // wrong letter
    expect(editDistance('cardiolgoy', 'cardiology')).toBe(1); // swapped neighbours
    expect(editDistance('bangalre', 'bangalore')).toBe(1);
    expect(editDistance('kolkota', 'kolkata')).toBe(1);
    expect(editDistance('nurse', 'nursing')).toBe(3);
    expect(editDistance('ICU', 'icu')).toBe(0); // case does not count
  });

  it('maxTypos: 2 for words of 5 letters or more, 1 below', () => {
    expect(maxTypos('icu')).toBe(1);
    expect(maxTypos('pune')).toBe(1);
    expect(maxTypos('nurse')).toBe(2);
    expect(maxTypos('cardiology')).toBe(2);
  });

  it('closestTerm: the nearest known word within the allowance; nothing for an exact or a far word', () => {
    const vocab = ['Cardiology', 'Radiology', 'Nurse', 'Pune', 'Kolkata', 'Bengaluru'];
    expect(closestTerm('cardiolgy', vocab)).toBe('Cardiology');
    expect(closestTerm('Radiolgoy', vocab)).toBe('Radiology');
    expect(closestTerm('kolkota', vocab)).toBe('Kolkata');
    expect(closestTerm('bengalore', vocab)).toBe('Bengaluru'); // 2 edits on a long word
    expect(closestTerm('pume', vocab)).toBe('Pune'); // 1 edit on a short word
    expect(closestTerm('puma', vocab)).toBeNull(); // 2 edits on a short word: too many
    expect(closestTerm('cardiology', vocab)).toBeNull(); // exact (any case): nothing to correct
    expect(closestTerm('CARDIOLOGY', vocab)).toBeNull();
    expect(closestTerm('zzzzzz', vocab)).toBeNull();
    expect(closestTerm('', vocab)).toBeNull();
  });

  it('closestTerm: ties go to the candidate closest in length, then alphabetical', () => {
    expect(closestTerm('pume', ['Pum', 'Pune'])).toBe('Pune');
    expect(closestTerm('punr', ['Punt', 'Pune'])).toBe('Pune');
  });

  it('correctText: fixes each misspelt word, keeps the rest as typed; null when nothing changes', () => {
    const vocab = ['Staff', 'Nurse', 'Cardiologist', 'Bengaluru', 'Kolkata', 'jobs'];
    expect(correctText('cardiolgist', vocab)).toBe('Cardiologist');
    expect(correctText('staf nurse in bengalore', vocab)).toBe('Staff nurse in Bengaluru');
    expect(correctText('Staff Nurse', vocab)).toBeNull();
    expect(correctText('', vocab)).toBeNull();
    expect(correctText('zzzz', vocab)).toBeNull();
    // Short words (1-2 letters) and numbers are never "corrected".
    expect(correctText('in 12 ot', vocab)).toBeNull();
    // Spaces are tidied only when a word is corrected.
    expect(correctText('  cardiolgist   ', vocab)).toBe('Cardiologist');
  });

  it('significantWords: lower-case words without the filler people type ("in", "jobs", "near")', () => {
    expect(significantWords('ICU jobs in Mumbai')).toEqual(['icu', 'mumbai']);
    expect(significantWords('Staff Nurse near me')).toEqual(['staff', 'nurse']);
    expect(significantWords('  ')).toEqual([]);
  });
});

describe('vocabulary from the loaded jobs and the profile lists', () => {
  it('terms: words of role, specialty, category, city and location, plus the specialty, state and place lists', () => {
    const { terms, places } = searchVocabulary(jobs);
    for (const t of ['Staff', 'Nurse', 'Cardiologist', 'Cardiology', 'Lab', 'Technician', 'Pathology', 'Doctors'])
      expect(terms).toContain(t);
    // Static lists: the profile builder's specialties and states, every place alias.
    for (const t of ['Radiology', 'Orthodontics', 'ICU', 'Karnataka', 'Bangalore', 'Mumbai']) expect(terms).toContain(t);
    // Places only: cities and locations of the jobs, the alias table and the states.
    for (const p of ['Kolkata', 'Bengaluru', 'Pune', 'Maharashtra', 'Bombay', 'Kerala']) expect(places).toContain(p);
    expect(places).not.toContain('Cardiologist');
    // No duplicates, no empty words, no connectives.
    expect(new Set(terms.map((t) => t.toLowerCase())).size).toBe(terms.length);
    expect(terms).not.toContain('');
    expect(terms).not.toContain('&');
  });

  it('copes with jobs missing city, category or location', () => {
    const bare = job({ id: 'b', role: 'Pharmacist', specialty: '', city: null, category: null, location: '' });
    expect(searchVocabulary([bare]).terms).toContain('Pharmacist');
  });
});

describe('suggestCorrection (what Search shows under "Showing results for")', () => {
  it('a misspelt role: the corrected role, city untouched', () => {
    expect(suggestCorrection('cardiolgist', '', jobs)).toEqual({ query: 'Cardiologist', city: '' });
  });

  it('a misspelt city: corrected against the cities of the jobs and the place table', () => {
    expect(suggestCorrection('', 'kolkota', jobs)).toEqual({ query: '', city: 'Kolkata' });
    expect(suggestCorrection('', 'Bangalre', jobs)).toEqual({ query: '', city: 'Bangalore' });
  });

  it('both fields wrong: both corrected', () => {
    expect(suggestCorrection('nurse', 'kolkota', jobs)).toEqual({ query: 'nurse', city: 'Kolkata' });
    expect(suggestCorrection('nuse', 'kolkota', jobs)).toEqual({ query: 'Nurse', city: 'Kolkata' });
  });

  it('nothing to correct: null (exact words, an old spelling that the aliases already cover, gibberish)', () => {
    expect(suggestCorrection('Cardiologist', 'Bengaluru', jobs)).toBeNull();
    expect(suggestCorrection('nurse', 'Bangalore', jobs)).toBeNull();
    expect(suggestCorrection('qqqqqq', '', jobs)).toBeNull();
    expect(suggestCorrection('', '', jobs)).toBeNull();
  });

  it('works without any loaded job (static lists only)', () => {
    expect(suggestCorrection('radiolgy', '', [])).toEqual({ query: 'Radiology', city: '' });
  });
});
