import { onlineManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import * as Network from 'expo-network';
import * as WebBrowser from 'expo-web-browser';
import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { delay, http, HttpResponse } from 'msw';
import { StyleSheet } from 'react-native';

import {
  applied,
  documentsRequested,
  documentsUploaded,
  interviewVirtual,
  offerSent,
  rejected,
} from '@/test/fixtures/applications';
import { installApplicationsBackend } from '@/test/msw/applications';
import { API } from '@/test/msw/handlers';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, radius, shadows } from '@/theme/tokens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
  jest.mocked(WebBrowser.openBrowserAsync).mockResolvedValue({ type: 'dismiss' } as never);
});
afterEach(() => {
  jest
    .mocked(Network.getNetworkStateAsync)
    .mockResolvedValue({ isConnected: true, isInternetReachable: true } as never);
  onlineManager.setOnline(true);
});

const jobOf = (row: { jobId?: unknown }) => makeJob({ id: String(row.jobId), role: 'Emergency Physician' });
const setup = (apps: unknown[]) => {
  installJobsBackend({ jobs: [] });
  return installApplicationsBackend({ apps: apps as never });
};
const open = (id: string) => startSignedIn(`/application/${id}`, 'application.screen');

describe('Application details: content', () => {
  it('shows the role, hospital and place, applied date, status, steps and last update', async () => {
    setup([applied]);
    await open(applied.id);
    expect(await screen.findByRole('header', { name: 'ICU Nurse' })).toBeOnTheScreen();
    // Round 2: the city wraps with the hospital's last word (no-break spaces; the matcher folds them into spaces).
    expect(screen.getByText(/Seed City Multispeciality Hospital/).props.children).toBe(
      'Seed City Multispeciality Hospital ·\u00A0Kolkata',
    );
    expect(screen.getByText('Applied 25 Oct 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Status: Applied')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Applied, current stage, 25 Oct 2026/)).toBeOnTheScreen();
    expect(screen.getByText('Application received by hospital')).toBeOnTheScreen();
  });

  it('D32 round 2: the native header says "Application"; the role is said once, by the hero title', async () => {
    setup([applied]);
    await open(applied.id);
    expect(await screen.findByRole('header', { name: 'ICU Nurse' })).toBeOnTheScreen();
    // The native header is not drawn in Jest; its config node carries the title the header will show.
    const titles: unknown[] = [];
    type Node = { type?: string; props?: { title?: unknown }; children?: unknown[] | null };
    const walk = (n: unknown) => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) return n.forEach(walk);
      const node = n as Node;
      if (node.type === 'RNSScreenStackHeaderConfig') titles.push(node.props?.title);
      node.children?.forEach(walk);
    };
    walk(screen.toJSON());
    expect(titles.at(-1)).toBe('Application');
  });

  it('D32: the action panel comes first, then the vertical timeline with its dates, then View job as a row', async () => {
    setup([interviewVirtual]);
    await open(interviewVirtual.id);
    await screen.findByTestId('action.card');
    // getAllByTestId returns the matches in render order.
    const ids = screen
      .getAllByTestId(/^(application\.status|action\.card|application\.timeline|application\.viewjob)$/)
      .map((el) => el.props.testID);
    expect(ids).toEqual(['application.status', 'action.card', 'application.timeline', 'application.viewjob']);
    // The timeline shows the stages with the dates the data has.
    expect(screen.getByLabelText(/^Interview, current stage/)).toBeOnTheScreen();
    const timeline = within(screen.getByTestId('application.timeline'));
    expect(timeline.getByText('21 Oct 2026')).toBeOnTheScreen();
    // Client review round 3: the interview date is labelled, and comes before the update sentence, so it does not read
    // as the time the status changed.
    const interviewRow = within(screen.getByTestId('application.timeline.row.2'));
    const lines = interviewRow.getAllByText(/.+/).map((el) => String(el.props.children));
    expect(lines).toEqual([
      'Interview',
      'Scheduled for 30 Oct 2026, 7:30 pm',
      expect.stringMatching(/^Status updated/),
    ]);
    // View job is a list row with a chevron, no longer a button.
    expect(screen.getByTestId('application.viewjob.chevron')).toBeOnTheScreen();
    expect(screen.getByTestId('application.viewjob.title')).toHaveTextContent('View job');
  });

  it('D33: the header, the progress and View job are website cards (white, radius 16, faint edge, card shadow)', async () => {
    setup([applied]);
    await open(applied.id);
    await screen.findByRole('header', { name: 'ICU Nurse' });
    for (const id of ['application.hero', 'application.progress', 'application.viewjob.card']) {
      expect(StyleSheet.flatten(screen.getByTestId(id).props.style)).toMatchObject({
        backgroundColor: colors.surface,
        borderRadius: radius.card,
        borderColor: colors.cardEdge,
        boxShadow: shadows.card,
      });
    }
    expect(
      within(screen.getByTestId('application.hero')).getByLabelText('Status: Applied'),
    ).toBeOnTheScreen();
    // Round 3: the applied date has the calendar icon, as on the list card.
    expect(
      within(screen.getByTestId('application.hero')).getByTestId('application.applied.icon'),
    ).toBeOnTheScreen();
    expect(screen.getByText(/^Applied \d/).props.numberOfLines).toBeUndefined();
  });

  it("View job opens the job page (the website's role link)", async () => {
    setup([applied]);
    installJobsBackend({ jobs: [jobOf(applied)] });
    await open(applied.id);
    await fireEvent.press(await screen.findByTestId('application.viewjob'));
    expect(await screen.findByTestId('job.screen')).toBeOnTheScreen();
  });

  it('Back returns to My Applications', async () => {
    setup([applied]);
    await startSignedIn('/applications', 'applications.screen');
    await fireEvent.press(await screen.findByTestId(`application.row.${applied.id}`));
    await screen.findByTestId('application.screen');
    // D32: no in-content Back button; the native header's back pops the screen.
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    await act(async () => router.back());
    expect(await screen.findByTestId('applications.screen')).toBeOnTheScreen();
  });

  it('a rejected application shows the closed sentence and the note from the hospital', async () => {
    setup([rejected]);
    await open(rejected.id);
    expect(await screen.findByText('Application closed by recruiter')).toBeOnTheScreen();
    expect(screen.getByText('The position has been filled.')).toBeOnTheScreen();
  });

  // D35: a submitted PDF opens in the in-app viewer (like the offer letter), not in the browser.
  it('uploaded documents are listed, each with a way to open it in the app', async () => {
    setup([documentsUploaded]);
    await open(documentsUploaded.id);
    const card = within(await screen.findByTestId('action.card'));
    expect(card.getByText('Documents Submitted')).toBeOnTheScreen();
    await fireEvent.press(card.getByTestId('action.submitted.open.0'));
    expect(screen).toHavePathname('/pdf-viewer');
    expect(screen).toHaveSearchParams({
      url: 'https://example.org/docs/degree-seed.pdf',
      title: 'Degree certificate',
    });
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  });
});

describe('Application details: answering', () => {
  it('shows the card for the status and, after Accept, the new status without leaving', async () => {
    setup([interviewVirtual]);
    await open(interviewVirtual.id);
    await fireEvent.press(await screen.findByTestId('action.interview.accept'));
    expect(await screen.findByText('Response recorded successfully!')).toBeOnTheScreen();
    expect(await screen.findByLabelText('Status: Interview Accepted')).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId('action.card')).not.toBeOnTheScreen());
  });

  it('an offer: Accept Offer changes the status to Offer Accepted', async () => {
    setup([offerSent]);
    await open(offerSent.id);
    await fireEvent.press(await screen.findByTestId('action.offer.accept'));
    expect(await screen.findByLabelText('Status: Offer Accepted')).toBeOnTheScreen();
  });

  it('the hospital changed it meanwhile: the refusal is shown and the screen shows the true status', async () => {
    const backend = setup([interviewVirtual]);
    await open(interviewVirtual.id);
    await screen.findByTestId('action.interview.accept');
    backend.apps[0]!.status = 'InterviewDeclined';
    await fireEvent.press(screen.getByTestId('action.interview.accept'));
    expect(await screen.findByText(/^Failed to update status:/)).toBeOnTheScreen();
    expect(await screen.findByLabelText('Status: Interview Declined')).toBeOnTheScreen();
  });

  it('upload the requested documents from here', async () => {
    setup([documentsRequested]);
    await open(documentsRequested.id);
    expect(await screen.findByText('Document Request')).toBeOnTheScreen();
    expect(screen.getByTestId('action.docs.files.pick.files')).toBeOnTheScreen();
  });
});

describe('Application details: loading, not found, error, offline', () => {
  it('shows a placeholder while the list loads', async () => {
    setup([applied]);
    server.use(
      http.get(`${API}/api/applications`, async () => {
        await delay(300);
        return HttpResponse.json([applied]);
      }),
    );
    await open(applied.id);
    expect(await screen.findByTestId('application.loading')).toBeOnTheScreen();
    expect(await screen.findByRole('header', { name: 'ICU Nurse' })).toBeOnTheScreen();
  });

  it('an application that is not in the list says so and leads back', async () => {
    setup([applied]);
    await open('does-not-exist');
    expect(await screen.findByText('Application not found')).toBeOnTheScreen();
    // Review of 6b83470 (UX 6): "My jobs", on its Applied part.
    expect(screen.getByTestId('application.notfound.back')).toHaveTextContent('My jobs');
    await fireEvent.press(screen.getByTestId('application.notfound.back'));
    expect(await screen.findByTestId('applications.screen')).toBeOnTheScreen();
    expect(screen.getByTestId('myjobs.segment.applied')).toBeSelected();
  });

  it('a failed load shows Try Again, and Try Again loads it', async () => {
    setup([applied]);
    let calls = 0;
    server.use(
      http.get(`${API}/api/applications`, () =>
        ++calls === 1 ? HttpResponse.json({ error: 'boom' }, { status: 500 }) : HttpResponse.json([applied]),
      ),
    );
    await open(applied.id);
    expect(await screen.findByTestId('application.error')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Try Again'));
    expect(await screen.findByRole('header', { name: 'ICU Nurse' })).toBeOnTheScreen();
  });

  it('offline: a clear message', async () => {
    jest
      .mocked(Network.getNetworkStateAsync)
      .mockResolvedValue({ isConnected: false, isInternetReachable: false } as never);
    setup([applied]);
    await open(applied.id);
    await act(async () => onlineManager.setOnline(false));
    expect(await screen.findByTestId('application.offline')).toBeOnTheScreen();
  });
});

// D36 item 19: each step shows its date (Applied 21 Oct → Reviewed 23 Oct → Interview …) from the milestone timestamps
// the backend already sends; a rescheduled interview shows its earlier slots.
describe('Application details: dates on the steps (D36)', () => {
  it('Applied, Reviewed and Interview each show their date', async () => {
    setup([interviewVirtual]);
    await open(interviewVirtual.id);
    const row = (i: number) => within(screen.getByTestId(`application.timeline.row.${i}`));
    expect(await screen.findByTestId('application.timeline.row.0')).toBeOnTheScreen();
    expect(row(0).getByText('21 Oct 2026')).toBeOnTheScreen();
    expect(row(1).getByText('23 Oct 2026')).toBeOnTheScreen();
    expect(row(2).getByText('Scheduled for 30 Oct 2026, 7:30 pm')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Reviewed, done, 23 Oct 2026/)).toBeOnTheScreen();
  });

  it('the offer step shows when the offer was sent', async () => {
    setup([offerSent]);
    await open(offerSent.id);
    const offer = within(await screen.findByTestId('application.timeline.row.4'));
    expect(offer.getByText('Offer sent 26 Oct 2026')).toBeOnTheScreen();
  });

  it('a rescheduled interview lists the earlier slots under the new one', async () => {
    const moved = {
      ...interviewVirtual,
      status: 'InterviewRescheduled',
      interviewHistory: {
        rescheduleCount: 1,
        history: [{ interviewDate: '2026-10-28T09:00:00.000Z', changedAt: '2026-10-27T10:00:00.000Z' }],
      },
    };
    setup([moved]);
    await open(moved.id);
    const row = within(await screen.findByTestId('application.timeline.row.2'));
    expect(row.getByText('Scheduled for 30 Oct 2026, 7:30 pm')).toBeOnTheScreen();
    expect(row.getByText('Moved from 28 Oct 2026, 2:30 pm')).toBeOnTheScreen();
  });

  // Review 2026-12-20 (bug #9): a history that repeats a slot, or lists the current one, showed the same line twice
  // (and React warned about the duplicate key). Each earlier slot shows once; the current one is not "moved from".
  it('a repeated or current slot in the history is listed once, or not at all', async () => {
    const moved = {
      ...interviewVirtual,
      status: 'InterviewRescheduled',
      interviewHistory: {
        rescheduleCount: 3,
        history: [
          { interviewDate: '2026-10-28T09:00:00.000Z' },
          { interviewDate: '2026-10-28T09:00:00.000Z' },
          { interviewDate: interviewVirtual.interviewDate },
        ],
      },
    };
    setup([moved]);
    await open(moved.id);
    const row = within(await screen.findByTestId('application.timeline.row.2'));
    expect(row.getAllByText(/^Moved from/)).toHaveLength(1);
    expect(row.getByText('Moved from 28 Oct 2026, 2:30 pm')).toBeOnTheScreen();
  });

  it('a history the app cannot read is ignored, not a crash', async () => {
    const odd = { ...interviewVirtual, interviewHistory: 'not json' };
    setup([odd]);
    await open(odd.id);
    expect(await screen.findByTestId('application.timeline.row.2')).toBeOnTheScreen();
    expect(screen.queryByText(/^Moved from/)).not.toBeOnTheScreen();
  });
});
