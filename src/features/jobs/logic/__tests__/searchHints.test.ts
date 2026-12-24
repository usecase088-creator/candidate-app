// Client 2026-12-21: "In search bar auto suggestions should come as placeholder and go, then a new suggestion should
// come". The list: recent searches first, then what the loaded jobs offer, then a fixed fallback.
// Client-eye review 2026-12-25: a fixed hint is offered only when searching it finds a job (typing "ICU jobs in
// Mumbai" and getting "No matches" was the result before), and the Home pill can ask for short hints so nothing is
// ellipsised at 320-360 pt ("Try 'Consultant Cardiologist in K...").
import type { Job } from '@/api/schemas/jobs';
import { publicJob } from '@/test/fixtures/jobs';

import { hint, hintMaxChars, MAX_HINTS, searchHints, STATIC_HINTS } from '../searchHints';

// The fixed hints are checked against the app's search, which reads every field: a neutral description and the
// right category, so a doctor is not found by "Staff Nurse" through the shared fixture's text.
const job = (over: Partial<Job>): Job => ({
  ...(publicJob as unknown as Job),
  tags: [],
  description: null,
  ...over,
});
const nurse = job({ id: 'n1', role: 'Staff Nurse', specialty: 'Nursing', city: 'Kolkata' });
const nurse2 = job({ id: 'n2', role: 'Staff Nurse', specialty: 'ICU', city: 'Kolkata' });
const doctor = job({ id: 'd', role: 'Cardiologist', specialty: 'Cardiology', city: 'Bengaluru', category: 'Doctors' });
const tech = job({ id: 't', role: 'Lab Technician', specialty: 'Pathology', city: null, category: 'Technicians' });

describe('searchHints', () => {
  it('wraps every suggestion as "Try \'...\'"', () => {
    expect(hint('Cardiologist')).toBe("Try 'Cardiologist'");
    expect(searchHints([], undefined).every((h) => /^Try '.+'$/.test(h))).toBe(true);
  });

  it('jobs not loaded yet: the fixed fallback list (nothing to check it against)', () => {
    expect(searchHints([], undefined)).toEqual(STATIC_HINTS.map(hint));
  });

  it('loaded, but no job matches a fixed hint: it is left out (typing it would find "No matches")', () => {
    expect(searchHints([], [])).toEqual([]);
    expect(searchHints([], [doctor])).toEqual([
      "Try 'Cardiologist'",
      "Try 'Cardiologist in Bengaluru'",
      "Try 'Cardiology'",
    ]);
  });

  it('a fixed hint that does find a job stays, after the hints from the jobs', () => {
    const icuMumbai = job({ id: 'i', role: 'ICU Nurse', specialty: 'Critical Care', city: 'Mumbai', category: 'Nurses' });
    const hints = searchHints([], [icuMumbai]);
    expect(hints).toEqual(["Try 'ICU Nurse'", "Try 'ICU Nurse in Mumbai'", "Try 'Critical Care'", "Try 'ICU jobs in Mumbai'"]);
  });

  it('recent searches first, then the most posted roles, a role in its busiest city, then specialties', () => {
    const hints = searchHints(['lab', 'icu'], [nurse, nurse2, doctor, tech]);
    expect(hints.slice(0, 2)).toEqual(["Try 'lab'", "Try 'icu'"]);
    expect(hints[2]).toBe("Try 'Staff Nurse'");
    expect(hints).toContain("Try 'Staff Nurse in Kolkata'");
    expect(hints).toContain("Try 'Cardiology'");
    expect(hints.length).toBeLessThanOrEqual(MAX_HINTS);
  });

  it('no repeats, whatever the case ("icu" was searched, so the ICU specialty is not offered again)', () => {
    const hints = searchHints(['ICU', 'icu '], [nurse2, doctor]);
    const lower = hints.map((h) => h.toLowerCase());
    expect(new Set(lower).size).toBe(lower.length);
    expect(lower.filter((h) => h === "try 'icu'")).toHaveLength(1);
  });

  it('at most three recent searches, at most MAX_HINTS in all', () => {
    const recent = ['a1', 'a2', 'a3', 'a4', 'a5'];
    const hints = searchHints(recent, [nurse, doctor, tech]);
    expect(hints.filter((h) => /^Try 'a\d'$/.test(h))).toHaveLength(3);
    expect(hints.length).toBeLessThanOrEqual(MAX_HINTS);
  });

  it('a job without a city gives no "in <city>" hint', () => {
    expect(searchHints([], [tech]).some((h) => h.includes(' in '))).toBe(false);
  });

  describe('short hints for the Home pill (maxChars)', () => {
    const consultant = job({
      id: 'c',
      role: 'Consultant Cardiologist',
      specialty: 'Cardiology',
      city: 'Kolkata',
      category: 'Doctors',
    });

    it('drops every hint longer than maxChars, keeping the order of the rest', () => {
      const all = searchHints([], [consultant]);
      expect(all).toContain("Try 'Consultant Cardiologist in Kolkata'");
      const short = searchHints([], [consultant], { maxChars: 32 });
      // The fixed "Cardiologist" stays: searching it finds the consultant.
      expect(short).toEqual(["Try 'Consultant Cardiologist'", "Try 'Cardiology'", "Try 'Cardiologist'"]);
    });

    it('without maxChars nothing is dropped (the Search field keeps the full list)', () => {
      expect(searchHints([], [consultant], {})).toEqual(searchHints([], [consultant]));
    });

    it('hintMaxChars: what fits the pill at a given width and font scale, fewer characters as text grows', () => {
      // 320 pt is the narrowest supported width; "Try 'Staff Nurse in Kolkata'" (28 chars) must not fit there.
      expect(hintMaxChars(320, 1)).toBeLessThan(28);
      expect(hintMaxChars(360, 1)).toBeGreaterThanOrEqual(28);
      expect(hintMaxChars(360, 1)).toBeLessThan(40);
      expect(hintMaxChars(390, 2)).toBeLessThan(hintMaxChars(390, 1));
      // The hint text itself grows at most 1.5x (RotatingPlaceholder), so the budget stops shrinking there.
      expect(hintMaxChars(390, 2)).toBe(hintMaxChars(390, 1.5));
      expect(hintMaxChars(390, 1)).toBeGreaterThanOrEqual(hintMaxChars(360, 1));
    });
  });
});
