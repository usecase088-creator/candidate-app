// Profile strength: one number from one source (client review D35, s50/s80). The percent is the website
// `computeCompleteness` (17 checks, model.ts); the checklist groups those 17 checks into 13 items, so "all items done"
// and "100%" always agree. The Profile tab and the builder both read it. Each item carries the builder step that edits
// it and a short action for the builder's "Next best fixes".
import { computeCompleteness, type ProfileJson } from '../builder/model';

export type ChecklistItem = { key: string; label: string; fix: string; done: boolean; step: number };
export type ProfileStrength = { percent: number; items: ChecklistItem[]; missing: ChecklistItem[] };

const has = (v: unknown) => !!v;
const filled = (v: unknown) => Array.isArray(v) && v.length > 0;

export function profileChecklist(p: ProfileJson): ChecklistItem[] {
  const item = (key: string, label: string, fix: string, done: boolean, step: number) => ({
    key,
    label,
    fix,
    done,
    step,
  });
  return [
    item('contact', 'Contact details', 'Add your contact details', has(p.name) && has(p.email) && has(p.phone), 0),
    item('location', 'Location', 'Add your location', has(p.state) || has(p.city), 0),
    item('work', 'Specialty & grade', 'Add your specialty and grade', has(p.specialty) && has(p.grade), 1),
    item(
      'registration',
      'Registration',
      'Add your registration and licence status',
      has(p.registrationNumber) && has(p.licenseStatus),
      2,
    ),
    item('education', 'Education', 'Add a qualification', filled(p.qualifications), 3),
    item('experience', 'Work experience', 'Add a clinical position', filled(p.experience), 4),
    item('clinicalSkills', 'Clinical skills', 'Add a clinical skill', filled(p.clinicalSkills), 5),
    item('procedures', 'Procedures', 'Add a procedure', filled(p.procedures), 6),
    item(
      'publications',
      'Publications',
      'Add a publication',
      filled(p.publicationDetails) || filled(p.publications),
      7,
    ),
    item('certifications', 'Certifications', 'Add a certification', filled(p.certifications), 9),
    item('languages', 'Languages', 'Add a language', filled(p.languages), 12),
    item('summary', 'Professional summary', 'Write a professional summary', has(p.summary), 13),
    item('documents', 'Documents', 'Tick the documents you have ready', filled(p.documentChecklist), 14),
  ];
}

export function profileStrength(p: ProfileJson): ProfileStrength {
  const items = profileChecklist(p);
  return { percent: computeCompleteness(p), items, missing: items.filter((i) => !i.done) };
}
