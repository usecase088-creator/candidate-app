import { type Application, ApplicationSchema } from '@/api/schemas/applications';
import { application, interviewInPerson, interviewVirtual, offerSent } from '@/test/fixtures/applications';

import { nextUp } from '../nextUp';

const parse = (row: Record<string, unknown>): Application => ApplicationSchema.parse(row);
// 20 Dec 2026, 10:00 in India (04:30 UTC).
const NOW = Date.parse('2026-12-20T04:30:00.000Z');

describe('nextUp: the interview or offer card at the top of Home (D36 item 17)', () => {
  it('nothing waiting: null', () => {
    expect(nextUp([parse(application())], NOW)).toBeNull();
  });

  // Phone check 2026-12-20: "am" wrapped onto its own line in the card; a no-break space keeps it with the time.
  // Client-eye review of e74ba69: "Join" on an interview not yet accepted. Until the candidate answers, the card asks
  // for an answer ("Respond" opens the application); once accepted, it offers the meeting link.
  it('an interview tomorrow, not answered yet: "Interview tomorrow, 11:00 am", asking for an answer', () => {
    const row = parse({ ...interviewVirtual, interviewDate: '2026-12-21T05:30:00.000Z' });
    expect(nextUp([row], NOW)).toEqual({
      kind: 'interview',
      id: row.id,
      title: 'Interview tomorrow, 11:00\u00A0am',
      subtitle: 'Emergency Physician · Seed City Multispeciality Hospital',
      joinUrl: null,
      needsAnswer: true,
    });
  });

  it('an accepted virtual interview: the meeting link to join', () => {
    const row = parse({
      ...interviewVirtual,
      status: 'InterviewAccepted',
      interviewDate: '2026-12-21T05:30:00.000Z',
    });
    expect(nextUp([row], NOW)).toMatchObject({
      joinUrl: 'https://example.org/meet/seed-interview',
      needsAnswer: false,
    });
  });

  it('today, and a later date with its day; an in-person interview has nothing to join', () => {
    const today = parse({ ...interviewInPerson, interviewDate: '2026-12-20T09:00:00.000Z' });
    expect(nextUp([today], NOW)).toMatchObject({ title: 'Interview today, 2:30\u00A0pm', joinUrl: null });
    const later = parse({ ...interviewInPerson, interviewDate: '2026-12-28T04:30:00.000Z' });
    expect(nextUp([later], NOW)).toMatchObject({ title: 'Interview on 28 Dec, 10:00\u00A0am' });
  });

  it('the soonest upcoming interview wins; past interviews are ignored', () => {
    const past = parse({ ...interviewVirtual, interviewDate: '2026-12-01T05:30:00.000Z' });
    const soon = parse({ ...interviewInPerson, interviewDate: '2026-12-22T04:30:00.000Z' });
    const later = parse({ ...interviewVirtual, id: 'x', interviewDate: '2026-12-25T04:30:00.000Z' });
    expect(nextUp([later, past, soon], NOW)).toMatchObject({ id: soon.id });
    expect(nextUp([past], NOW)).toBeNull();
  });

  it('an accepted interview still shows; a declined one does not', () => {
    const accepted = parse({
      ...interviewVirtual,
      status: 'InterviewAccepted',
      interviewDate: '2026-12-21T05:30:00.000Z',
    });
    expect(nextUp([accepted], NOW)).toMatchObject({ kind: 'interview' });
    const declined = parse({
      ...interviewVirtual,
      status: 'InterviewDeclined',
      interviewDate: '2026-12-21T05:30:00.000Z',
    });
    expect(nextUp([declined], NOW)).toBeNull();
  });

  it('an offer waiting for an answer: "Offer received"', () => {
    const row = parse(offerSent);
    expect(nextUp([row], NOW)).toEqual({
      kind: 'offer',
      id: row.id,
      title: 'Offer received',
      subtitle: 'Anaesthetist · Seed Valley Care Centre',
    });
  });

  it('an upcoming interview comes before an offer', () => {
    const interview = parse({ ...interviewInPerson, interviewDate: '2026-12-22T04:30:00.000Z' });
    expect(nextUp([parse(offerSent), interview], NOW)).toMatchObject({ kind: 'interview' });
  });
});
