import type { Job } from '@/api/schemas/jobs';
import { publicJob } from '@/test/fixtures/jobs';

import {
  activeFilterChips,
  activeFilterCount,
  applyFilters,
  categoriesOf,
  citiesOf,
  DEFAULT_FILTERS,
  type FilterState,
  jobMatchesSearch,
  SORT_LABELS,
  withoutFilter,
} from '../filter';

const job = (over: Partial<Job>): Job => ({
  ...(publicJob as unknown as Job),
  tags: [],
  responsibilities: [],
  requirements: [],
  perks: [],
  postedDays: 0,
  // No postedOn: these jobs set their age with postedDays (the fallback). The shared fixture's postedOn would date
  // them all 25 Oct 2026, and the app now works the age out from postedOn (bug fix 2026-12-19).
  postedOn: null,
  ...over,
});

const nurse = job({
  id: 'n',
  role: 'Staff Nurse',
  city: 'Kolkata',
  category: 'Nurses',
  salaryMax: 4.5,
  postedDays: 2,
  postedOn: null,
  type: 'Full-time',
  experienceMin: 1,
  experienceMax: 5,
  matchPercent: 60,
});
const doctor = job({
  id: 'd',
  role: 'Cardiologist',
  specialty: 'Cardiology',
  city: 'Bengaluru',
  location: 'Bengaluru, Karnataka',
  category: 'Doctors',
  salaryMax: 40,
  postedDays: 0,
  postedOn: null,
  type: 'Locum',
  experienceMin: 8,
  experienceMax: 15,
  matchPercent: 90,
  tags: ['DM'],
  description: '<p>Cath lab <b>lead</b></p>',
});
const tech = job({
  id: 't',
  role: 'Lab Technician',
  city: 'Pune',
  category: 'Technicians',
  salaryMax: 3,
  postedDays: 9,
  postedOn: null,
  type: 'Part-time',
  experienceMin: 0,
  experienceMax: 2,
});
const jobs = [nurse, doctor, tech];

describe('jobMatchesSearch (website lib/jobSearch.ts)', () => {
  it('empty query and city match everything', () => {
    expect(jobMatchesSearch(nurse, '', '')).toBe(true);
    expect(jobMatchesSearch(nurse, '  ', '  ')).toBe(true);
  });
  it('is case-insensitive over role, specialty, hospital, location, city, category, type and tags', () => {
    expect(jobMatchesSearch(doctor, 'CARDIO', '')).toBe(true);
    expect(jobMatchesSearch(doctor, 'locum', '')).toBe(true);
    expect(jobMatchesSearch(doctor, 'dm', '')).toBe(true);
    expect(jobMatchesSearch(doctor, 'seed city', '')).toBe(true);
    expect(jobMatchesSearch(doctor, 'doctors', '')).toBe(true);
    expect(jobMatchesSearch(doctor, 'dentist', '')).toBe(false);
  });
  it('searches the description with HTML tags stripped', () => {
    expect(jobMatchesSearch(doctor, 'cath lab', '')).toBe(true);
    expect(jobMatchesSearch(doctor, 'lead', '')).toBe(true);
    expect(jobMatchesSearch(doctor, '<b>', '')).toBe(false);
  });
  it('city matches city + location', () => {
    expect(jobMatchesSearch(doctor, '', 'karnataka')).toBe(true);
    expect(jobMatchesSearch(doctor, '', 'bengal')).toBe(true);
    expect(jobMatchesSearch(nurse, '', 'bengaluru')).toBe(false);
  });
  it('needs both text and city', () => {
    expect(jobMatchesSearch(doctor, 'cardio', 'pune')).toBe(false);
  });
});

describe('applyFilters', () => {
  const run = (over: Partial<FilterState>) =>
    applyFilters(jobs, { query: '', city: '', category: null, ...DEFAULT_FILTERS, ...over }).map((j) => j.id);

  it('default: all jobs, latest first (postedDays ascending)', () => {
    expect(run({})).toEqual(['d', 'n', 't']);
  });
  // Bug (2026-12-19): postedDays is always 0 from the backend, so "Latest roles" sorts by postedOn.
  it('latest first by postedOn when every postedDays is the stale 0', () => {
    const dated = (id: string, postedOn: string) => ({ ...jobs[0]!, id, postedDays: 0, postedOn });
    const list = [
      dated('old', '2026-11-01T10:00:00.000Z'),
      dated('new', '2026-12-18T10:00:00.000Z'),
      dated('mid', '2026-12-05T10:00:00.000Z'),
    ];
    const ids = applyFilters(list, { query: '', city: '', category: null, ...DEFAULT_FILTERS }).map(
      (j) => j.id,
    );
    expect(ids).toEqual(['new', 'mid', 'old']);
  });
  it('cities (exact match on job.city)', () => {
    expect(run({ cities: ['Kolkata', 'Pune'] })).toEqual(['n', 't']);
  });
  it('minExp keeps jobs whose min OR max reaches it', () => {
    expect(run({ minExp: 6 })).toEqual(['d']);
    expect(run({ minExp: 5 })).toEqual(['d', 'n']);
    expect(run({ minExp: 3 })).toEqual(['d', 'n']);
  });
  it('minSalary uses salaryMax', () => {
    expect(run({ minSalary: 4 })).toEqual(['d', 'n']);
    expect(run({ minSalary: 10 })).toEqual(['d']);
  });
  it('types', () => {
    expect(run({ types: ['Locum', 'Part-time'] })).toEqual(['d', 't']);
  });
  it('category is exact', () => {
    expect(run({ category: 'Nurses' })).toEqual(['n']);
  });
  it('sort salary: salaryMax high to low', () => {
    expect(run({ sort: 'salary' })).toEqual(['d', 'n', 't']);
  });
  it('sort relevance: matchPercent high to low, missing last', () => {
    expect(run({ sort: 'relevance' })).toEqual(['d', 'n', 't']);
  });
  it('filters combine', () => {
    expect(run({ query: 'nurse', cities: ['Kolkata'], minSalary: 4, types: ['Full-time'] })).toEqual(['n']);
  });
  it('does not change the input list', () => {
    const copy = [...jobs];
    applyFilters(jobs, { query: '', city: '', category: null, ...DEFAULT_FILTERS, sort: 'salary' });
    expect(jobs).toEqual(copy);
  });
});

describe('lists for the filter UI', () => {
  it('citiesOf: distinct, sorted, no blanks', () => {
    expect(citiesOf([...jobs, job({ city: null }), job({ city: '' }), job({ city: 'Pune' })])).toEqual([
      'Bengaluru',
      'Kolkata',
      'Pune',
    ]);
  });
  it('categoriesOf: distinct real category values, sorted, no blanks', () => {
    expect(categoriesOf([...jobs, job({ category: null })])).toEqual(['Doctors', 'Nurses', 'Technicians']);
  });
});

describe('activeFilterCount and labels', () => {
  it('counts cities + types + each of minExp, minSalary and a non-default sort', () => {
    expect(activeFilterCount(DEFAULT_FILTERS)).toBe(0);
    expect(
      activeFilterCount({ cities: ['A', 'B'], types: ['Locum'], minExp: 2, minSalary: 4, sort: 'salary' }),
    ).toBe(6);
  });
  it('sort labels are the website wording', () => {
    expect(SORT_LABELS).toEqual({
      latest: 'Latest roles',
      salary: 'Salary high to low',
      relevance: 'Profile relevance',
    });
  });
});

describe('activeFilterChips (website "Active filters" chips, same order) and withoutFilter', () => {
  const all = {
    cities: ['Pune', 'Kolkata'],
    types: ['Locum'],
    minExp: 3,
    minSalary: 10,
    sort: 'salary' as const,
  };

  it('none for the default filters', () => {
    expect(activeFilterChips(DEFAULT_FILTERS)).toEqual([]);
  });
  it('cities, types, "N+ yrs", "₹N+ LPA", then the sort; one chip per active filter', () => {
    const chips = activeFilterChips(all);
    expect(chips.map((c) => c.label)).toEqual([
      'Pune',
      'Kolkata',
      'Locum',
      '3+ yrs',
      '₹10+ LPA',
      'Salary high to low',
    ]);
    expect(chips.map((c) => c.id)).toEqual([
      'city.Pune',
      'city.Kolkata',
      'type.Locum',
      'exp',
      'salary',
      'sort',
    ]);
    expect(chips).toHaveLength(activeFilterCount(all));
  });
  it('withoutFilter drops just that one filter', () => {
    const [pune, , locum, exp, salary, sort] = activeFilterChips(all);
    expect(withoutFilter(all, pune!)).toEqual({ ...all, cities: ['Kolkata'] });
    expect(withoutFilter(all, locum!)).toEqual({ ...all, types: [] });
    expect(withoutFilter(all, exp!)).toEqual({ ...all, minExp: 0 });
    expect(withoutFilter(all, salary!)).toEqual({ ...all, minSalary: 0 });
    expect(withoutFilter(all, sort!)).toEqual({ ...all, sort: 'latest' });
  });
});

// Client 2026-12-21: "Bangalore" must find "Bengaluru" (searchNormalize.ts), and a phrase such as "Staff Nurse in
// Kolkata" must still find the job when it is not one exact substring.
describe('search: place spellings and phrases', () => {
  // The shared fixture's location ("Kolkata, West Bengal") and description ("Staff nurse for...") would make the
  // technician a legitimate match for "Staff Nurse in Kolkata"; this one is unambiguously in Pune.
  const techPune = job({ ...tech, specialty: 'Pathology', location: 'Pune, Maharashtra', description: null });
  const run = (over: Partial<FilterState>) =>
    applyFilters([nurse, doctor, techPune], { query: '', city: '', category: null, ...DEFAULT_FILTERS, ...over }).map(
      (j) => j.id,
    );

  it('the role field: an old place name finds the new one and the other way round', () => {
    expect(jobMatchesSearch(doctor, 'Bangalore', '')).toBe(true);
    expect(jobMatchesSearch(doctor, 'bangalore', '')).toBe(true);
    expect(jobMatchesSearch(nurse, 'Calcutta', '')).toBe(true);
    expect(jobMatchesSearch(tech, 'poona', '')).toBe(true);
    expect(jobMatchesSearch(nurse, 'Bangalore', '')).toBe(false);
  });

  it('the city field too, also inside a longer location', () => {
    expect(jobMatchesSearch(doctor, '', 'Bangalore')).toBe(true);
    expect(jobMatchesSearch(nurse, '', 'calcutta')).toBe(true);
    expect(jobMatchesSearch(nurse, 'nurse', 'Bangalore')).toBe(false);
    expect(run({ city: 'bangalore' })).toEqual(['d']);
  });

  it('the city filter chips: "Bangalore" selects the Bengaluru jobs', () => {
    expect(run({ cities: ['Bangalore'] })).toEqual(['d']);
    expect(run({ cities: ['Calcutta', 'Pune'] })).toEqual(['n', 't']);
  });

  it('a phrase that is not one substring: every word must appear, filler ("in", "jobs") is ignored', () => {
    expect(run({ query: 'Staff Nurse in Kolkata' })).toEqual(['n']);
    expect(run({ query: 'cardiologist jobs in bangalore' })).toEqual(['d']);
    expect(run({ query: 'lab technician pune' })).toEqual(['t']);
    expect(run({ query: 'nurse pune' })).toEqual([]);
  });

  it('the website substring match wins whenever it finds something (the phrase fallback only runs on nothing)', () => {
    // "cath lab" is in the doctor's description; the fallback would also pick up the Lab Technician.
    expect(run({ query: 'cath lab' })).toEqual(['d']);
    expect(run({ query: 'zzz' })).toEqual([]);
  });
});
