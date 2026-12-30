// The generated CV as plain data. The in-app preview and the PDF both draw from this, so they cannot disagree.
// Client review 2026-12-18 ("a recruiter-ready resume, not a webpage"): one column in reading order, no figures that
// are zero, the registration said once. Everything is read defensively: the profile is loose JSON from the server.
export type CvItem = {
  heading: string;
  sub?: string;
  /** Right-hand label: a period, a citation count, a year. */
  tag?: string;
  body?: string;
  /** Plain values written as text (job details, skills, role types). */
  chips?: string[];
  /** Key procedures of a job, written after the description. */
  keyChips?: string[];
};
export type CvSectionKind =
  | 'experience'
  | 'education'
  | 'registration'
  | 'publications'
  | 'procedures'
  | 'highlights'
  | 'certifications'
  | 'skills'
  | 'systems'
  | 'languages'
  | 'availability';
export type CvSection = {
  title: string;
  /** What the section holds: the screen and the PDF lay it out by this, not by its title. */
  kind: CvSectionKind;
  items: CvItem[];
  /** Research figures that exist (citations, h-index, i10-index); never zero or missing ones. */
  stats?: [string, string][];
  /** Small lines under the items (Scholar, ORCID). */
  notes?: string[];
};
export type CvContactKind = 'email' | 'phone' | 'location' | 'linkedin';
export type Cv = {
  name: string;
  titleLine: string;
  summary: string;
  contact: string[];
  contactLines: [CvContactKind, string][];
  /** The career in plain words ("7+ years experience"); anything zero is left out. */
  figures: string[];
  sections: CvSection[];
};

type Row = Record<string, unknown>;
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const rows = (v: unknown): Row[] =>
  Array.isArray(v) ? v.filter((x): x is Row => typeof x === 'object' && x !== null) : [];
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.map(text).filter(Boolean) : []);
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const join = (parts: unknown[], sep: string) => parts.map(text).filter(Boolean).join(sep);

function parseDate(val: unknown, isEnd = false): Date | null {
  const s = text(val);
  if (!s || /^(present|current)$/i.test(s)) return null;
  const m = s.match(/^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?/);
  if (m) {
    const month = m[2] ? Number(m[2]) - 1 : isEnd ? 11 : 0;
    const day = m[3] ? Number(m[3]) : isEnd && !m[2] ? 31 : 1;
    const d = new Date(Number(m[1]), month, day);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDate(value: unknown): string {
  const s = text(value);
  if (!s) return '';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

/** "Jan 2018 – Present": the CV and the Profile tab write periods the same way (client review D35, s51/s70). */
export const formatPeriod = (start: unknown, end: unknown, current: unknown) =>
  [formatDate(start), current ? 'Present' : formatDate(end)].filter(Boolean).join(' – ');

/** Website calculateExperienceYears: overlapping jobs are counted once, rounded to half a year. */
function experienceYears(experience: Row[]): number {
  const now = Date.now();
  const spans: [number, number][] = [];
  for (const e of experience) {
    const start = parseDate(e.start);
    if (!start) continue;
    const open = e.current || !text(e.end) || /^(present|current)$/i.test(text(e.end));
    const end = open ? now : (parseDate(e.end, true)?.getTime() ?? now);
    if (start.getTime() < end) spans.push([start.getTime(), end]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const s of spans) {
    const last = merged[merged.length - 1];
    if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1]);
    else merged.push([s[0], s[1]]);
  }
  const years = merged.reduce((t, [a, b]) => t + (b - a), 0) / (1000 * 60 * 60 * 24) / 365.25;
  return years <= 0.1 ? 0 : Math.round(years * 2) / 2;
}

const formatLPA = (min: number, max: number) =>
  min === 0 && max === 0 ? 'Unpaid / Stipend' : min === max ? `₹${min} LPA` : `₹${min}–${max} LPA`;

type Publication = { title: string; meta: string; doi: string; citations: number };

function publicationsOf(p: Row): Publication[] {
  const detailed = rows(p.publicationDetails)
    .filter((x) => text(x.title) || text(x.journal) || text(x.authors))
    .map((x) => ({
      title: text(x.title) || 'Untitled publication',
      meta: join([text(x.authors), join([x.journal, x.year], ' ')], ' · '),
      doi: text(x.doi),
      citations: num(x.citations),
    }));
  if (detailed.length > 0) return detailed;
  return strings(p.publications).map((title) => ({ title, meta: 'Publication', doi: '', citations: 0 }));
}

/** "https://www.linkedin.com/in/x/" → "linkedin.com/in/x": short enough for one masthead line. */
function shortLink(v: unknown): string {
  return (typeof v === 'string' ? v.trim() : '')
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '');
}

/** Client 2026-12-21: "Kolkata, West Bengal" (the website prints the state only); one of them when the other is missing. */
function locationOf(p: Row): string {
  const city = text(p.city);
  const state = text(p.state);
  return city && state && city.toLowerCase() !== state.toLowerCase() ? `${city}, ${state}` : state || city;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** A research figure worth printing: present and not zero. */
const shown = (v: string) => v !== '' && v !== '0' && v !== '-' && v !== '—';

/** The one-line headline under the name, on the CV and the Profile tab: grade · specialty, else the saved headline. */
export function headlineOf(p: Row): string {
  return join([p.grade, text(p.specialty) || text(p.role)], ' · ') || text(p.headline);
}

export function buildCv(profile: Row): Cv {
  const p = profile;
  const experience = rows(p.experience);
  const years = num(p.yearsExperience) > 0 ? num(p.yearsExperience) : experienceYears(experience);
  const publications = publicationsOf(p);
  const citations = text(p.totalCitations) || String(publications.reduce((t, x) => t + x.citations, 0) || '');
  const procedures = rows(p.procedures).filter((x) => text(x.name));
  const procedureVolume = procedures.reduce((t, x) => t + num(x.count), 0);
  const qualifications = rows(p.qualifications);
  const certifications = rows(p.certifications);
  const highlights = rows(p.professionalHighlights);
  const clinicalSkills = strings(p.clinicalSkills);
  const technicalSkills = strings(p.technicalSkills);
  const languages = strings(p.languages);
  const preferred = strings(p.preferredRoleTypes);
  const preferredLocations = strings(p.preferredLocations);
  const expMin = num(p.expectedSalaryMin);
  const expMax = num(p.expectedSalaryMax);
  const sections: CvSection[] = [];
  const add = (s: CvSection) => {
    if (s.items.length > 0) sections.push(s);
  };

  add({
    title: 'Experience',
    kind: 'experience',
    items: experience.map((e) => ({
      heading: text(e.role),
      sub: join([e.hospital, e.city], ' · '),
      tag: formatPeriod(e.start, e.end, e.current),
      body: text(e.summary) || undefined,
      chips: [e.specialty, e.hospitalType, e.department, e.patientLoad, e.rota].map(text).filter(Boolean),
      keyChips: strings(e.keyProcedures),
    })),
  });
  add({
    title: 'Education & Qualifications',
    kind: 'education',
    items: qualifications.map((q) => ({
      heading: text(q.degree),
      sub: text(q.institution),
      tag: text(q.year) || undefined,
    })),
  });
  // Client review D35: council, number and status together, here only (not in the masthead).
  add({
    title: 'Registration & Licensing',
    kind: 'registration',
    items: (
      [
        ['Council', text(p.registrationCouncil)],
        ['Reg. no.', text(p.registrationNumber)],
        ['Licence status', text(p.licenseStatus)],
        ['Specialist register', text(p.specialistRegisterStatus)],
        ['Renewal', formatDate(p.revalidationDate)],
        ['Indemnity', text(p.indemnityProvider)],
        ['Work status', text(p.rightToWork)],
      ] as const
    )
      .filter(([, v]) => v)
      .map(([k, v]) => ({ heading: k, tag: v })),
  });
  if (publications.length > 0) {
    const notes = [
      text(p.scholarUrl) && `Scholar: ${text(p.scholarUrl)}`,
      text(p.orcid) && `ORCID: ${text(p.orcid)}`,
    ].filter((x): x is string => Boolean(x));
    const stats = (
      [
        ['Citations', citations],
        ['h-index', text(p.hIndex)],
        ['i10-index', text(p.i10Index)],
      ] as [string, string][]
    ).filter(([, v]) => shown(v));
    add({
      title: 'Publications & Research',
      kind: 'publications',
      stats: stats.length > 0 ? stats : undefined,
      notes: notes.length > 0 ? notes : undefined,
      items: publications.map((x) => ({
        heading: x.title,
        sub: x.meta,
        tag: x.citations > 0 ? plural(x.citations, 'citation', 'citations') : undefined,
        body: x.doi ? `DOI/PMID: ${x.doi}` : undefined,
      })),
    });
  }
  add({
    title: 'Procedures',
    kind: 'procedures',
    items: procedures.map((x) => ({
      heading: text(x.name),
      tag: num(x.count) > 0 ? text(x.count) : undefined,
    })),
  });
  add({
    title: 'Audit, Teaching & Leadership',
    kind: 'highlights',
    items: highlights.map((h) => ({
      heading: text(h.title),
      sub: text(h.category) || undefined,
      tag: text(h.year) || undefined,
      body: text(h.detail) || undefined,
    })),
  });
  add({
    title: 'Certifications',
    kind: 'certifications',
    items: certifications.map((c) => ({
      heading: text(c.name),
      sub: text(c.issuer) || undefined,
      tag: text(c.year) || undefined,
    })),
  });
  // Client review D35: one block instead of three one-line sections.
  add({
    title: 'Skills & Languages',
    kind: 'skills',
    items: (
      [
        ['Clinical', clinicalSkills],
        ['Technical', technicalSkills],
        ['Languages', languages],
      ] as const
    )
      .filter(([, list]) => list.length > 0)
      .map(([heading, chips]) => ({ heading, chips: [...chips] })),
  });
  add({
    title: 'Availability',
    kind: 'availability',
    // Website order: the availability, the expected salary, then the preferred role types.
    items: [
      { heading: join([p.availability, p.availabilityStatus], ' · ') } as CvItem,
      ...(expMin > 0 || expMax > 0 ? [{ heading: `Expected: ${formatLPA(expMin, expMax)}` }] : []),
      ...(preferred.length > 0 ? [{ heading: '', chips: preferred }] : []),
      ...(preferredLocations.length > 0
        ? [{ heading: `Preferred locations: ${preferredLocations.join(', ')}` }]
        : []),
    ].filter((i) => i.heading || i.chips),
  });

  const contactLines = (
    [
      ['email', text(p.email)],
      ['phone', text(p.phone)],
      ['location', locationOf(p)],
      ['linkedin', shortLink(p.linkedinUrl)],
    ] as [CvContactKind, string][]
  ).filter(([, v]) => v);
  const procedureFigure = procedureVolume > 0 ? `${procedureVolume}+ procedures` : '';

  return {
    name: text(p.name),
    titleLine: headlineOf(p),
    summary: text(p.summary),
    contact: contactLines.map(([, v]) => v),
    contactLines,
    figures: [
      years > 0 ? `${years}+ years experience` : '',
      procedureFigure,
      publications.length > 0 ? plural(publications.length, 'publication', 'publications') : '',
      shown(citations) ? `${citations} citations` : '',
    ].filter(Boolean),
    sections,
  };
}
