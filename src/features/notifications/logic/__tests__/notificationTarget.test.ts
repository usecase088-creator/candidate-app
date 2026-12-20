import type { Application } from '@/api/schemas/applications';
import { ApplicationListSchema } from '@/api/schemas/applications';
import { application } from '@/test/fixtures/applications';

import { notificationRoute } from '../notificationTarget';

const app = (id: string, role: string, hospital: string, updatedAt: string): Application =>
  ApplicationListSchema.parse([
    application({ id, updatedAt, job: { id: `job-${id}`, role, hospital, customApplicationFields: [] } }),
  ])[0]!;

const icu = app('a1', 'ICU Nurse', 'Seed City Hospital', '2026-10-20T10:00:00Z');
const icuOther = app('a2', 'ICU Nurse', 'Valley Care Centre', '2026-10-25T10:00:00Z');
const cardio = app('a3', 'Cardiologist', 'Seed City Hospital', '2026-10-22T10:00:00Z');
const apps = [icu, icuOther, cardio];

const note = (title: string, message: string, link: string | null = '/applications') => ({
  title,
  message,
  link,
});

// D36 item 23 (client): a notification opens the place it is about. The backend links every candidate notification
// to the general "/applications" list, so the app finds the application the message names.
describe('notificationRoute', () => {
  it('opens the one application whose job and hospital the message names', () => {
    expect(
      notificationRoute(
        note(
          'Offer Letter Received',
          'You have received an offer letter from Seed City Hospital for ICU Nurse.',
        ),
        apps,
      ),
    ).toBe('/application/a1');
  });

  it('the job title alone is enough when only one application has it', () => {
    expect(
      notificationRoute(
        note('Interview Scheduled', 'Your interview for Cardiologist has been scheduled on 30 Oct.'),
        apps,
      ),
    ).toBe('/application/a3');
  });

  // Review of e74ba69 (bug 3): the backend's interview texts name only the job, never the hospital. "Most recently
  // updated" could open the other hospital's application (it changed later for another reason). Now the stage the
  // notification is about decides; when that still leaves several, the list opens instead of a guess.
  it('several applications for the same title and no hospital: the one at the stage the notification is about', () => {
    const atInterview = { ...icu, status: 'InterviewScheduled' } as Application;
    expect(
      notificationRoute(note('Interview Rescheduled', 'Your interview for ICU Nurse has been rescheduled.'), [
        atInterview,
        icuOther,
        cardio,
      ]),
    ).toBe('/application/a1');
    const atOffer = { ...icuOther, status: 'OfferSent' } as Application;
    expect(
      notificationRoute(note('Offer Letter Received', 'An offer letter for ICU Nurse.'), [
        icu,
        atOffer,
        cardio,
      ]),
    ).toBe('/application/a2');
  });

  it('several applications for the same title, none or both at that stage: the list, not a guess', () => {
    expect(
      notificationRoute(
        note('Interview Rescheduled', 'Your interview for ICU Nurse has been rescheduled.'),
        apps,
      ),
    ).toBe('/applications');
  });

  it('matching ignores letter case', () => {
    expect(notificationRoute(note('x', 'your interview for cardiologist is set'), apps)).toBe(
      '/application/a3',
    );
  });

  it('no application named: the list', () => {
    expect(
      notificationRoute(
        note('Application Closed', 'A hospital closed your application for Pharmacist.'),
        apps,
      ),
    ).toBe('/applications');
  });

  it('no applications loaded: the list', () => {
    expect(notificationRoute(note('Offer', 'Offer for ICU Nurse'), [])).toBe('/applications');
  });

  it('a link that already names a screen is kept', () => {
    expect(notificationRoute(note('New job', 'ICU Nurse at Seed City Hospital', '/jobs/j9'), apps)).toBe(
      '/job/j9',
    );
    expect(notificationRoute(note('x', 'ICU Nurse', '/applications/a9'), apps)).toBe('/application/a9');
  });

  it('a link the app has no screen for (or none) opens nothing', () => {
    expect(notificationRoute(note('Plan renewed', 'ICU Nurse', '/settings'), apps)).toBeNull();
    expect(notificationRoute(note('Hello', 'ICU Nurse', null), apps)).toBeNull();
  });
});
