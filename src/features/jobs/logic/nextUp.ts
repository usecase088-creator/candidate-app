// D36 item 17: the one thing waiting for the candidate, shown at the top of Home. An upcoming interview first (the
// soonest), else an offer that needs an answer. Times are India time, like everywhere else in the app.
import type { Application } from '@/api/schemas/applications';
import { formatIndianDate, formatIstDateTime, interviewPlace } from '@/features/applications/logic/interview';

export type NextUp =
  | {
      kind: 'interview';
      id: string;
      title: string;
      subtitle: string;
      /** The meeting link, once the interview is accepted (nothing to join before the candidate says yes). */
      joinUrl: string | null;
      /** Still waiting for the candidate's answer (Accept / Reschedule / Decline on the application). */
      needsAnswer: boolean;
    }
  | { kind: 'offer'; id: string; title: string; subtitle: string };

const INTERVIEW_STATUSES = new Set(['InterviewScheduled', 'InterviewAccepted', 'InterviewRescheduled']);
/** An interview that started up to this long ago still shows (the candidate may be joining late). */
const GRACE_MS = 2 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const subtitleOf = (a: Application) => `${a.job.role} · ${a.job.hospital}`;

/** "today" / "tomorrow" / "on 28 Dec", by the date in India. */
function dayWord(iso: string, now: number): string {
  const day = formatIndianDate(iso);
  if (day === formatIndianDate(new Date(now).toISOString())) return 'today';
  if (day === formatIndianDate(new Date(now + DAY_MS).toISOString())) return 'tomorrow';
  return `on ${day.split(' ').slice(0, 2).join(' ')}`;
}

export function nextUp(apps: readonly Application[], now: number = Date.now()): NextUp | null {
  const interviews = apps
    .filter((a) => INTERVIEW_STATUSES.has(a.status) && a.interviewDate)
    .map((a) => ({ a, at: Date.parse(a.interviewDate as string) }))
    .filter(({ at }) => !Number.isNaN(at) && at >= now - GRACE_MS)
    .sort((x, y) => x.at - y.at);
  const first = interviews[0];
  if (first) {
    const iso = first.a.interviewDate as string;
    // A no-break space keeps "am"/"pm" with the time (phone check 2026-12-20: it wrapped alone).
    const time = (formatIstDateTime(iso).split(', ')[1] ?? '').replace(' ', '\u00A0');
    const place = interviewPlace(first.a);
    // Client-eye review of e74ba69: no "Join" before the candidate has accepted; the card asks for an answer.
    const needsAnswer = first.a.status === 'InterviewScheduled';
    return {
      kind: 'interview',
      id: first.a.id,
      title: `Interview ${dayWord(iso, now)}, ${time}`,
      subtitle: subtitleOf(first.a),
      joinUrl: !needsAnswer && place.kind === 'link' ? place.url : null,
      needsAnswer,
    };
  }
  const offer = apps.find((a) => a.status === 'OfferSent');
  if (offer) return { kind: 'offer', id: offer.id, title: 'Offer received', subtitle: subtitleOf(offer) };
  return null;
}
