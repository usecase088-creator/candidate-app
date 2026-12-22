// Response bodies shaped like the backend's (../job/backend/src/lib/helpers.ts formatJob, govJobRoutes, intlJobRoutes).

/** One item of GET /api/jobs (seeded "Staff Nurse" job). */
export const publicJob = {
  id: '5eed0000-0000-4000-8000-00000000b001',
  role: 'Staff Nurse',
  category: 'Nurses',
  specialty: 'Nursing',
  subSpecialty: null,
  location: 'Kolkata, West Bengal',
  city: 'Kolkata',
  salaryMin: 3,
  salaryMax: 4.5,
  experienceMin: 1,
  experienceMax: 5,
  experience: null,
  type: 'Full-time',
  shift: 'Rotational',
  status: 'Active',
  closedReason: null,
  postedDays: 0,
  postedOn: '2026-10-25T10:00:00.000Z',
  createdAt: '2026-10-25T10:00:00.000Z',
  updatedAt: '2026-10-25T10:00:00.000Z',
  visibilityEndsAt: null,
  description: 'Staff nurse for the medical ward.',
  responsibilities: [],
  requirements: [],
  perks: [],
  tags: ['GNM', 'B.Sc Nursing'],
  isFlagged: false,
  customApplicationFields: [],
  hospitalId: '5eed0000-0000-4000-8000-00000000a001',
  hospital: 'Seed City Multispeciality Hospital',
  hospitalLogoUrl: null,
  hospitalVerified: true,
  hospitalAbout: 'Test hospital for local development.',
  postedById: '3097c596-478e-4770-a4e1-b028e7007de8',
  postedBy: {
    id: '3097c596-478e-4770-a4e1-b028e7007de8',
    name: 'Test Recruiter',
    email: 'recruiter@apronhanger.test',
  },
  applicants: 0,
  shortlisted: 0,
};

/** One item of GET /api/gov-jobs. */
export const govJob = {
  id: 'g1',
  examAuthority: 'AIIMS',
  name: 'Nursing Officer Recruitment',
  lastDate: '2026-11-30T00:00:00.000Z',
  link: 'https://example.gov.in/notice.pdf',
  createdAt: '2026-10-01T00:00:00.000Z',
};

/** One item of GET /api/intl-jobs. */
export const intlJob = {
  id: 'i1',
  jobPosition: 'Staff Nurse',
  specialty: 'ICU',
  city: 'London',
  country: 'United Kingdom',
  countryFlag: '🇬🇧',
  payscale: '£30k–£38k',
  experience: '2+ yrs',
  qualification: 'B.Sc Nursing',
  license: 'NMC',
  visaSponsorship: 'Sponsorship',
  applyLink: 'https://example.co.uk/apply',
  lastDate: null,
  createdAt: '2026-10-01T00:00:00.000Z',
};

/** One item of GET /api/saved-jobs after the hotfix (PR 1): `applicants` only, no `applications`, no `postedBy`. */
export const savedJobItem = {
  savedAt: '2026-10-26T09:00:00.000Z',
  job: (() => {
    const { postedBy: _postedBy, ...job } = publicJob;
    return job;
  })(),
};

/** Candidate row of GET /api/candidates/me (only what job matching reads). */
export const candidateMe = {
  id: 'c1',
  name: 'Test Candidate',
  role: null,
  experienceYears: 0,
  location: null,
  cvSource: null,
  profile: null,
  preferredLocations: [],
};

/** A built-in-form profile (`profile` of GET /api/candidates/me, website `Profile`). */
export const formProfile = {
  role: 'Nursing Professionals & Paramedics',
  yearsExperience: 3,
  city: 'Kolkata',
  state: 'West Bengal',
  preferredLocations: ['Kolkata'],
  clinicalSkills: ['GNM'],
  technicalSkills: [],
  completeness: 80,
};

/** Every computeCompleteness check filled: profile strength 100% (the Home nudge card must not show). */
export const completeProfile = {
  ...formProfile,
  name: 'Test Candidate',
  email: 'test@example.test',
  phone: '9830000000',
  registrationNumber: 'WBNC/1',
  specialty: 'ICU',
  grade: 'Senior Resident',
  licenseStatus: 'Active',
  summary: 'ICU nurse.',
  qualifications: [{ degree: 'GNM', institution: 'Seed', year: '2019' }],
  experience: [{ role: 'Staff Nurse', hospital: 'Seed City Hospital', start: '2020-01', current: true }],
  procedures: [{ name: 'IV cannulation', count: 100 }],
  certifications: [{ name: 'BLS', issuer: 'AHA', year: '2023' }],
  publications: ['Ward audit'],
  documentChecklist: ['Medical registration certificate'],
  languages: ['English'],
  completeness: 100,
};

/** GET /api/candidates/me/insights?days=7 (feat/profile-views, client 2026-12-21). */
export const insights = {
  days: 7,
  views: {
    total: 12,
    previousTotal: 8,
    uniqueViewers: 5,
    byKind: { search: 7, profile: 3, cv: 2 },
    recent: [{ kind: 'cv', createdAt: '2026-12-21T10:00:00.000Z', jobId: 'n1', jobRole: 'Staff Nurse', hospitalName: 'Seed City Hospital' }],
  },
  applications: { days: 7, applied: 3, matchAverage: 71, matchBuckets: { high: 1, medium: 2, low: 0 }, byStatus: { Applied: 2, Reviewed: 1 } },
  topHospitals: [],
};
