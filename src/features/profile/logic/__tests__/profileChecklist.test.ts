import { computeCompleteness } from '../../builder/model';
import { profileChecklist, profileStrength } from '../profileChecklist';

// Client review D35 (s50/s80): one strength number from one source. The checklist covers every completeness check
// (website computeCompleteness, 17 checks) in 13 items, so "all items done" and "100%" always agree, and the profile
// and the builder show the same number.
const full = {
  name: 'Dr. A',
  email: 'a@b.test',
  phone: '9876500088',
  city: 'Kolkata',
  specialty: 'Medicine',
  grade: 'Consultant',
  registrationNumber: 'WB/1',
  licenseStatus: 'Active',
  summary: 'Physician.',
  experience: [{ role: 'Consultant' }],
  qualifications: [{ degree: 'MBBS' }],
  clinicalSkills: ['Emergency Care'],
  procedures: [{ name: 'PCI', count: 2 }],
  certifications: [{ name: 'ACLS' }],
  publications: ['A note'],
  documentChecklist: ['Degree'],
  languages: ['English'],
};

describe('profileChecklist / profileStrength', () => {
  it('lists the 13 items in order with their builder steps', () => {
    expect(profileChecklist(full).map((i) => [i.label, i.step])).toEqual([
      ['Contact details', 0],
      ['Location', 0],
      ['Specialty & grade', 1],
      ['Registration', 2],
      ['Education', 3],
      ['Work experience', 4],
      ['Clinical skills', 5],
      ['Procedures', 6],
      ['Publications', 7],
      ['Certifications', 9],
      ['Languages', 12],
      ['Professional summary', 13],
      ['Documents', 14],
    ]);
  });

  it('a full profile is 100% with every item done and nothing missing', () => {
    const s = profileStrength(full);
    expect(s.percent).toBe(100);
    expect(s.items.every((i) => i.done)).toBe(true);
    expect(s.missing).toEqual([]);
  });

  it('the percent is always computeCompleteness, and below 100 at least one item is open', () => {
    for (const drop of Object.keys(full)) {
      const p = { ...full, [drop]: '' };
      const s = profileStrength(p);
      expect(s.percent).toBe(computeCompleteness(p));
      expect(s.percent).toBeLessThan(100);
      expect(s.missing.length).toBeGreaterThan(0);
    }
  });

  it('marks every item open on an empty profile and tolerates wrong types', () => {
    expect(profileStrength({}).items.some((i) => i.done)).toBe(false);
    expect(profileChecklist({ experience: 'x', clinicalSkills: null }).some((i) => i.done)).toBe(false);
  });

  it('missing items carry a short action', () => {
    expect(profileStrength({ ...full, languages: [] }).missing.map((i) => i.fix)).toEqual(['Add a language']);
  });
});
