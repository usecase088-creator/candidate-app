// D36 item 23 (client): tapping a notification opens the place it is about. The backend links every candidate
// notification to the general "/applications" list (applicationRoutes.ts notifyCandidate), not to the application, so
// for that link the app finds the application the notification names: by job title, then hospital (most recently
// updated first), then the stage it is about. Anything else goes through src/lib/linking.ts as before. A backend link "/applications/<id>" would
// make this unnecessary (needs Raj's OK; see DECISIONS D36).
import type { Application } from '@/api/schemas/applications';
import { resolveLink } from '@/lib/linking';

export type NotificationText = { title: string; message: string; link?: string | null };

const GENERIC = '/applications';

/** Which statuses a notification is about, from its words (backend texts: applicationRoutes.ts notifyCandidate). */
const STAGES = [
  {
    words: /interview/,
    statuses: new Set([
      'InterviewScheduled',
      'InterviewAccepted',
      'InterviewRescheduled',
      'RescheduleRequested',
      'InterviewCompleted',
      'NextRound',
    ]),
  },
  { words: /offer/, statuses: new Set(['OfferSent', 'OfferAccepted', 'OfferRejected']) },
  {
    words: /document/,
    statuses: new Set([
      'DocumentsRequested',
      'DocumentsUploaded',
      'DocumentsApproved',
      'AdditionalDocumentsRequired',
      'DocumentsRejected',
    ]),
  },
];

const updatedTime = (a: Application) => Date.parse(a.updatedAt ?? a.appliedOn ?? '') || 0;

/** The application a notification is about, or null when its text names none of them. */
export function matchApplication(text: string, apps: readonly Application[]): Application | null {
  const hay = text.toLowerCase();
  const named = apps.filter((a) => a.job.role.trim() && hay.includes(a.job.role.trim().toLowerCase()));
  if (named.length === 0) return null;
  // "ICU Nurse" beats "Nurse" when the message says "ICU Nurse".
  const longest = Math.max(...named.map((a) => a.job.role.trim().length));
  const byRole = named.filter((a) => a.job.role.trim().length === longest);
  const byHospital = byRole.filter(
    (a) => a.job.hospital.trim() && hay.includes(a.job.hospital.trim().toLowerCase()),
  );
  if (byHospital.length > 0)
    return [...byHospital].sort((x, y) => updatedTime(y) - updatedTime(x))[0] ?? null;
  if (byRole.length === 1) return byRole[0] ?? null;
  // Review of e74ba69 (bug 3): the interview texts name only the job, so several applications can share it. The stage
  // the notification is about decides; still several (or none): no guess, the list opens.
  const stage = STAGES.find((s) => s.words.test(hay));
  const atStage = stage ? byRole.filter((a) => stage.statuses.has(a.status)) : [];
  return atStage.length === 1 ? (atStage[0] ?? null) : null;
}

/** The app route a notification opens, or null when it opens nothing. */
export function notificationRoute(n: NotificationText, apps: readonly Application[]): string | null {
  const route = resolveLink(n.link);
  if (route !== GENERIC) return route;
  const app = matchApplication(`${n.title}\n${n.message}`, apps);
  return app ? `/application/${app.id}` : GENERIC;
}
