// "Application readiness" of the profile form. Client review D35 (s50 showed 94%, s80 90% for the same user): the
// builder now shows the Profile tab's number from the same source, profileStrength on the profile the form would save
// (website computeCompleteness), and the first three open checklist items as "Next best fixes".
import { profileStrength } from '../logic/profileChecklist';
import { type Draft, profileFromDraft } from './model';

export type Readiness = { score: number; missing: string[]; left: number };

const MAX_FIXES = 3;

export function builderReadiness(s: Draft): Readiness {
  const { percent, missing } = profileStrength(profileFromDraft(s, {}));
  return { score: percent, missing: missing.slice(0, MAX_FIXES).map((i) => i.fix), left: missing.length };
}
