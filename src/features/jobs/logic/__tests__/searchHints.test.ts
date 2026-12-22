// Client 2026-12-21: "In search bar auto suggestions should come as placeholder and go, then a new suggestion should
// come". The list: recent searches first, then what the loaded jobs offer, then a fixed fallback.
import type { Job } from '@/api/schemas/jobs';
import { publicJob } from '@/test/fixtures/jobs';

import { hint, MAX_HINTS, searchHints, STATIC_HINTS } from '../searchHints';

const job = (over: Partial<Job>): Job => ({ ...(publicJob as unknown as Job), tags: [], ...over });
const nurse = job({ id: 'n1', role: 'Staff Nurse', specialty: 'Nursing', city: 'Kolkata' });
const nurse2 = job({ id: 'n2', role: 'Staff Nurse', specialty: 'ICU', city: 'Kolkata' });
const doctor = job({ id: 'd', role: 'Cardiologist', specialty: 'Cardiology', city: 'Bengaluru' });
const tech = job({ id: 't', role: 'Lab Technician', specialty: 'Pathology', city: null });

describe('searchHints', () => {
  it('wraps every suggestion as "Try \'...\'"', () => {
    expect(hint('Cardiologist')).toBe("Try 'Cardiologist'");
    expect(searchHints([], []).every((h) => /^Try '.+'$/.test(h))).toBe(true);
  });

  it('nothing searched, nothing loaded: the fixed fallback list', () => {
    expect(searchHints([], [])).toEqual(STATIC_HINTS.map(hint));
  });

  it('recent searches first, then the most posted roles, a role in its busiest city, specialties, then the fallback', () => {
    const hints = searchHints(['lab', 'icu'], [nurse, nurse2, doctor, tech]);
    expect(hints.slice(0, 2)).toEqual(["Try 'lab'", "Try 'icu'"]);
    expect(hints[2]).toBe("Try 'Staff Nurse'");
    expect(hints).toContain("Try 'Staff Nurse in Kolkata'");
    expect(hints).toContain("Try 'Cardiology'");
    expect(hints.length).toBeLessThanOrEqual(MAX_HINTS);
    // Little data: the fallback fills the rest, in its order.
    const few = searchHints([], [doctor]);
    expect(few).toEqual([
      "Try 'Cardiologist'",
      "Try 'Cardiologist in Bengaluru'",
      "Try 'Cardiology'",
      "Try 'Staff Nurse in Bengaluru'",
      "Try 'ICU jobs in Mumbai'",
      "Try 'Radiology'",
    ]);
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
    expect(searchHints([], [tech]).some((h) => h.includes(' in '))).toBe(
      STATIC_HINTS.some((h) => h.includes(' in ')),
    );
  });
});
