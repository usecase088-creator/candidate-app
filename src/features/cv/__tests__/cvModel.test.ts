import { buildCv, formatPeriod, headlineOf } from '../cvModel';
import { buildCvHtml } from '../cvHtml';

const profile = {
  name: 'Dr. Ananya Sengupta',
  headline: 'Consultant Cardiologist · 7 years experience',
  email: 'ananya@example.test',
  phone: '9830012345',
  city: 'Kolkata',
  state: 'West Bengal',
  grade: 'Consultant',
  specialty: 'Cardiology',
  role: 'Clinical Practitioners & Super Specialists (MBBS/ MD Physician/ MD/MS / DM / MCh / DNB-SS etc)',
  summary: 'DM Cardiology with 7 years of practice.',
  registrationNumber: 'WBMC/2017/45821',
  registrationCouncil: 'West Bengal Medical Council',
  licenseStatus: 'Active',
  yearsExperience: 7,
  qualifications: [{ degree: 'DM Cardiology', institution: 'PGIMER', year: '2019' }],
  experience: [
    {
      role: 'Consultant Cardiologist',
      hospital: 'AMRI Hospitals',
      city: 'Kolkata',
      start: '2021-08-01',
      end: '',
      current: true,
      specialty: 'Interventional Cardiology',
      summary: 'Leads the cath lab.',
      keyProcedures: ['PTCA'],
    },
  ],
  clinicalSkills: ['PTCA', 'Echocardiography'],
  technicalSkills: ['EPIC EMR'],
  procedures: [{ name: 'Angiography', count: 850 }],
  certifications: [{ name: 'ACLS', issuer: 'AHA', year: '2024' }],
  publicationDetails: [
    {
      title: 'Primary PCI outcomes',
      authors: 'Sengupta A.',
      journal: 'Indian Heart Journal',
      year: '2023',
      doi: '10.1/x',
      citations: 18,
    },
  ],
  professionalHighlights: [{ category: 'Teaching', title: 'ECG sessions', detail: 'Weekly', year: '2022' }],
  languages: ['English', 'Bengali'],
  availability: '30 days notice',
  expectedSalaryMin: 32,
  expectedSalaryMax: 48,
  preferredRoleTypes: ['Full-time'],
  linkedinUrl: 'https://www.linkedin.com/in/ananya-sengupta/',
};

describe('buildCv', () => {
  const cv = buildCv(profile);

  it('has the masthead: name, title line and contact', () => {
    expect(cv.name).toBe('Dr. Ananya Sengupta');
    expect(cv.titleLine).toBe('Consultant · Cardiology');
    expect(cv.contact).toEqual([
      'ananya@example.test',
      '9830012345',
      'Kolkata, West Bengal',
      'linkedin.com/in/ananya-sengupta',
    ]);
  });

  // Client 2026-12-21 ("incomplete details"): the city a recruiter looks for, and the LinkedIn the profile saves.
  it('writes the location as "city, state" and each alone when the other is missing', () => {
    const loc = (p: Record<string, unknown>) => buildCv(p).contactLines.find(([k]) => k === 'location')?.[1];
    expect(loc({ city: 'Kolkata', state: 'West Bengal' })).toBe('Kolkata, West Bengal');
    expect(loc({ state: 'West Bengal' })).toBe('West Bengal');
    expect(loc({ city: 'Kolkata' })).toBe('Kolkata');
    expect(loc({ city: 'Delhi', state: 'Delhi' })).toBe('Delhi');
  });

  it('adds the LinkedIn profile as a short link, and nothing for an empty or non-link value', () => {
    const li = (v: unknown) => buildCv({ linkedinUrl: v }).contactLines.find(([k]) => k === 'linkedin')?.[1];
    expect(li('https://www.linkedin.com/in/ananya/')).toBe('linkedin.com/in/ananya');
    expect(li('linkedin.com/in/ananya')).toBe('linkedin.com/in/ananya');
    expect(li('')).toBeUndefined();
    expect(li(42)).toBeUndefined();
  });

  it('sums up the career in plain words, leaving out anything that is zero', () => {
    expect(cv.figures).toEqual(['7+ years experience', '850+ procedures', '1 publication', '18 citations']);
    const fresh = buildCv({ name: 'A', experience: [] });
    expect(fresh.figures).toEqual([]);
    expect(buildCv({ name: 'A', publications: ['x', 'y'] }).figures).toEqual(['2 publications']);
  });

  it('writes the experience period with an en dash (Aug 2021 – Present)', () => {
    const exp = cv.sections.find((s) => s.kind === 'experience')!;
    expect(exp.title).toBe('Experience');
    expect(exp.items[0]?.tag).toMatch(/Aug 2021 – Present/);
    expect(exp.items[0]?.heading).toBe('Consultant Cardiologist');
    expect(exp.items[0]?.sub).toBe('AMRI Hospitals · Kolkata');
  });

  it('orders the sections like a recruiter reads a resume and leaves out empty ones', () => {
    expect(cv.sections.map((s) => s.title)).toEqual([
      'Experience',
      'Education & Qualifications',
      'Registration & Licensing',
      'Publications & Research',
      'Procedures',
      'Audit, Teaching & Leadership',
      'Certifications',
      'Skills & Languages',
      'Availability',
    ]);
    // Client review 2026-12-18: no empty sections, not even an empty Availability.
    expect(buildCv({ name: 'A' }).sections).toEqual([]);
  });

  it('formats the expected salary as the website does', () => {
    const a = cv.sections.find((s) => s.kind === 'availability')!;
    expect(a.items.map((i) => i.heading)).toContain('Expected: ₹32–48 LPA');
  });

  it('falls back to the legacy publication list', () => {
    const c = buildCv({ name: 'A', publications: ['Old paper'] });
    expect(c.sections.find((s) => s.kind === 'publications')?.items[0]?.heading).toBe('Old paper');
  });

  it('survives wrong types from the server', () => {
    expect(() =>
      buildCv({ name: 5, experience: 'x', procedures: [null, { name: 3 }], languages: [1] }),
    ).not.toThrow();
  });
});

// Client review D35 (s70/s71): the registration is said once, all of it in one section (not split between the
// masthead and a near-empty section).
describe('registration appears once', () => {
  const cv = buildCv({ ...profile, specialistRegisterStatus: 'On register' });

  it('the section holds council, number and status together; the masthead has none of it', () => {
    const reg = cv.sections.find((s) => s.kind === 'registration')!;
    expect(reg.items.map((i) => [i.heading, i.tag])).toEqual([
      ['Council', 'West Bengal Medical Council'],
      ['Reg. no.', 'WBMC/2017/45821'],
      ['Licence status', 'Active'],
      ['Specialist register', 'On register'],
    ]);
    expect(cv).not.toHaveProperty('registrationLine');
  });

  it('with only a number and council the section still shows them', () => {
    const only = buildCv({ name: 'A', registrationNumber: 'X1', registrationCouncil: 'NMC' });
    expect(only.sections.find((s) => s.kind === 'registration')?.items.map((i) => i.tag)).toEqual(['NMC', 'X1']);
  });
});

// Client review D35 (s70/s71): small one-line sections are grouped into one block.
describe('skills and languages are one block', () => {
  it('has a row per kind with its values', () => {
    const skills = buildCv(profile).sections.find((s) => s.kind === 'skills')!;
    expect(skills.title).toBe('Skills & Languages');
    expect(skills.items.map((i) => i.heading)).toEqual(['Clinical', 'Technical', 'Languages']);
    expect(skills.items[2]?.chips).toEqual(['English', 'Bengali']);
  });

  it('leaves out an empty row and the whole block when all are empty', () => {
    expect(buildCv({ name: 'A', languages: ['Hindi'] }).sections.find((s) => s.kind === 'skills')?.items).toEqual([
      { heading: 'Languages', chips: ['Hindi'] },
    ]);
    expect(buildCv({ name: 'A' }).sections.find((s) => s.kind === 'skills')).toBeUndefined();
  });
});

describe('shared formatting with the Profile tab', () => {
  it('formatPeriod writes "Jan 2018 – Present"', () => {
    expect(formatPeriod('2018-01', '', true)).toBe('Jan 2018 – Present');
    expect(formatPeriod('2018-01', '2020-06', false)).toBe('Jan 2018 – Jun 2020');
  });

  it('headlineOf is the CV title line, falling back to the saved headline', () => {
    expect(headlineOf({ grade: 'Consultant', specialty: 'Cardiology' })).toBe('Consultant · Cardiology');
    expect(headlineOf({ headline: 'General Physician' })).toBe('General Physician');
  });
});

describe('publications and research', () => {
  it('lists the research figures that exist and drops zero or missing ones', () => {
    const pubs = buildCv({ ...profile, hIndex: '6', orcid: '0000-0001' }).sections.find(
      (s) => s.kind === 'publications',
    )!;
    expect(pubs.stats).toEqual([
      ['Citations', '18'],
      ['h-index', '6'],
    ]);
    expect(pubs.notes).toEqual(['ORCID: 0000-0001']);
    expect(pubs.items[0]!.body).toBe('DOI/PMID: 10.1/x');
  });

  it('a paper with no citations has no "0 cites" tag', () => {
    const c = buildCv({ name: 'A', publicationDetails: [{ title: 'P', journal: 'J' }] });
    const pubs = c.sections.find((s) => s.kind === 'publications')!;
    expect(pubs.items[0]!.tag).toBeUndefined();
    expect(pubs.stats).toBeUndefined();
  });
});

describe('experience details', () => {
  it('keeps the job details and the key procedures as data for plain text', () => {
    const job = buildCv(profile).sections.find((s) => s.kind === 'experience')!.items[0]!;
    expect(job.chips).toEqual(['Interventional Cardiology']);
    expect(job.keyChips).toEqual(['PTCA']);
  });

  it('orders Availability: availability, expected salary, then role types', () => {
    const a = buildCv(profile).sections.find((s) => s.kind === 'availability')!;
    expect(a.items.map((i) => i.heading)).toEqual(['30 days notice', 'Expected: ₹32–48 LPA', '']);
    expect(a.items[2]!.chips).toEqual(['Full-time']);
  });

  // Client 2026-12-21: the profile saves the job-search status and the preferred cities; a recruiter needs both.
  it('adds the job-search status to the notice line and the preferred locations last', () => {
    const a = buildCv({
      ...profile,
      availabilityStatus: 'Open to Opportunities',
      preferredLocations: ['Kolkata', 'Bengaluru'],
    }).sections.find((s) => s.kind === 'availability')!;
    expect(a.items.map((i) => i.heading)).toEqual([
      '30 days notice · Open to Opportunities',
      'Expected: ₹32–48 LPA',
      '',
      'Preferred locations: Kolkata, Bengaluru',
    ]);
  });
});

describe('buildCvHtml: a printed resume, not a web page', () => {
  const html = buildCvHtml(buildCv({ ...profile, hIndex: '6' }));

  it('is a complete page with the name, the summary and the sections', () => {
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('Dr. Ananya Sengupta');
    expect(html).toContain('Professional Summary');
    expect(html).toContain('Experience');
    expect(html).toContain('AMRI Hospitals');
  });

  it('escapes anything a user typed, so a name cannot add markup or scripts to the PDF', () => {
    const bad = buildCvHtml(
      buildCv({
        name: '<script>alert(1)</script>',
        summary: 'a & b "c"',
        clinicalSkills: ['<img src=x onerror=1>'],
      }),
    );
    expect(bad).not.toContain('<script>');
    expect(bad).not.toContain('<img');
    expect(bad).toContain('&lt;script&gt;');
    expect(bad).toContain('a &amp; b &quot;c&quot;');
  });

  it('has no gradient header, badge, icons, tiles, chips or rounded document frame', () => {
    expect(html).not.toMatch(/linear-gradient/);
    expect(html).not.toContain('Doctor CV');
    expect(html).not.toContain('<svg');
    expect(html).not.toMatch(/class="(metrics|creds|chips?|pill|key|accent|stats)"/);
    expect(html).not.toMatch(/border-radius/);
  });

  it('is one column, A4 with 14 mm margins, and keeps entries and headings together across pages', () => {
    expect(html).toContain('@page { size: A4; margin: 14mm; }');
    expect(html).not.toContain('class="side"');
    expect(html).toMatch(/\.entry \{[^}]*break-inside: avoid/);
    expect(html).toMatch(/h2 \{[^}]*break-after: avoid/);
  });

  it('writes skills and key procedures as plain comma-separated text', () => {
    expect(html).toContain('PTCA, Echocardiography');
    expect(html).toContain('Key procedures: PTCA');
  });

  it('shows the registration once, in its section', () => {
    expect(html.match(/WBMC\/2017\/45821/g)).toHaveLength(1);
    expect(html).toMatch(/<h2>Registration &amp; Licensing<\/h2>[\s\S]*WBMC\/2017\/45821[\s\S]*Licence status/);
  });

  it('writes each contact item whole (no break inside an item)', () => {
    expect(html).toContain('<span class="c">Kolkata, West Bengal</span>');
    expect(html).toContain('<span class="c">linkedin.com/in/ananya-sengupta</span>');
  });

  it('lays procedures out as a two-column plain list', () => {
    expect(html).toMatch(/class="procs"[\s\S]*Angiography — 850/);
  });

  // Client 2026-12-21: "hazy". An A4 page shrunk to a phone screen washed out the light grey 9 pt lines. Text is
  // now dark (no grey lighter than #3B4558) and nothing reads below 9.5 pt.
  it('prints readable text: dark greys only and no text under 9.5 pt', () => {
    const colours = [...html.matchAll(/color: (#[0-9A-Fa-f]{6})/g)].map((m) => m[1]!.toUpperCase());
    expect(colours).not.toContain('#596475');
    const sizes = [...html.matchAll(/font-size: ([\d.]+)pt/g)].map((m) => Number(m[1]));
    expect(Math.min(...sizes.filter((n) => n !== 9))).toBeGreaterThanOrEqual(9.5);
    expect(sizes).not.toContain(9);
    expect(html).toMatch(/body \{[^}]*font-size: 10\.5pt/);
  });

  it('never prints a zero figure', () => {
    const fresh = buildCvHtml(buildCv({ name: 'A', publicationDetails: [{ title: 'P' }] }));
    expect(fresh).not.toMatch(/\b0 (citations|publications|cites)/);
    expect(fresh).not.toContain('0+ years');
  });
});
