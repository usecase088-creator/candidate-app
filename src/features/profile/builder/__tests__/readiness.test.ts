import { type Draft, emptyDraft } from '../model';
import { profileStrength } from '../../logic/profileChecklist';
import { profileFromDraft } from '../model';
import { builderReadiness } from '../readiness';

// Website ProfileFormWizard `computeDoctorReadiness`: ten checks on the form state, rounded percent, the first three
// that fail as "Next best fixes".
const full = (): Draft => ({
  ...emptyDraft(),
  fullName: 'Dr. A',
  email: 'a@x.test',
  phone: '9000000000',
  specialty: 'Cardiology',
  registrationNumber: 'WB/1',
  registrationCouncil: 'NMC',
  licenseStatus: 'Active',
  qualifications: [{ degree: 'MBBS', institution: 'CMC', year: '2012' }],
  experience: [
    {
      role: 'Consultant',
      hospital: 'AMRI',
      city: '',
      start: '',
      end: '',
      summary: '',
      specialty: '',
      hospitalType: '',
      department: '',
      patientLoad: '',
      rota: '',
      keyProcedures: [],
    },
  ],
  clinicalSkills: ['PTCA'],
  procedures: [{ name: 'PCI', count: 10 }],
  publications: ['A note'],
  documentChecklist: ['Medical degree certificate'],
  summary: 'Consultant cardiologist with seven years of tertiary care.',
});

// Client review D35 (s50 94% vs s80 90%): the builder shows the Profile tab's number, from the same source
// (profileStrength on the profile the form would save), and the first three open items as "Next best fixes".
const withPolish = (): Draft => ({
  ...full(),
  city: 'Kolkata',
  grade: 'Consultant',
  languages: ['English'],
  certifications: [{ name: 'ACLS', issuer: 'AHA', year: '2020' }],
});

describe('builderReadiness (same source as the Profile tab strength)', () => {
  it('a complete form is 100% with nothing missing', () => {
    expect(builderReadiness(withPolish())).toEqual({ score: 100, missing: [], left: 0 });
  });

  it('equals profileStrength of the profile the form saves', () => {
    const d = { ...withPolish(), procedures: [], documentChecklist: [] };
    const s = profileStrength(profileFromDraft(d, {}));
    expect(builderReadiness(d)).toEqual({
      score: s.percent,
      missing: ['Add a procedure', 'Tick the documents you have ready'],
      left: 2,
    });
  });

  it('lists at most three fixes, in checklist order', () => {
    const r = builderReadiness(emptyDraft());
    expect(r.missing).toHaveLength(3);
    expect(r.left).toBeGreaterThan(3);
    expect(r.missing[0]).toBe('Add your contact details');
  });
});
