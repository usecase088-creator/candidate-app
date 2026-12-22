// D36 item 2 (client approved 2026-12-20): the Applications tab becomes "My jobs" with Saved · Applied · Interviews at
// the top, like Indeed. Applied is the applications list as before (status tabs and all); Interviews keeps only the
// applications at the interview stage; Saved is the saved-jobs list.
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { Dimensions } from 'react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import { application, applied, interviewVirtual, offerSent, rejected } from '@/test/fixtures/applications';
import { installApplicationsBackend } from '@/test/msw/applications';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';

import { isInterviewStage } from '../logic/status';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

const savedJob = makeJob({ id: 's1', role: 'Staff Nurse' });
const accepted = application({ id: 'acc-1', status: 'InterviewAccepted' });

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
  installJobsBackend({ jobs: [savedJob], saved: [{ savedAt: '2026-12-01T09:00:00.000Z', job: savedJob }] });
  installApplicationsBackend({ apps: [applied, interviewVirtual, accepted, offerSent, rejected] as never });
});

const open = () => startSignedIn('/applications', 'myjobs.screen');

describe('My jobs tab', () => {
  it('the tab and its title say "My jobs"', async () => {
    await open();
    expect(screen.getByTestId('tabs.applications.label')).toHaveTextContent('My jobs');
    expect(await screen.findByRole('header', { name: 'My jobs' })).toBeOnTheScreen();
  });

  it('has Saved · Applied · Interviews at the top, Applied selected, showing the applications list', async () => {
    await open();
    const bar = screen.getByTestId('myjobs.segments');
    expect(within(bar).getByTestId('myjobs.segment.saved')).toHaveTextContent('Saved');
    expect(within(bar).getByTestId('myjobs.segment.applied')).toHaveTextContent('Applied');
    // The label, then the waiting-invitations badge (client-eye review of e74ba69).
    expect(within(bar).getByTestId('myjobs.segment.interviews')).toHaveTextContent(/^Interviews/);
    expect(screen.getByTestId('myjobs.segment.applied')).toBeSelected();
    expect(await screen.findByTestId('applications.screen')).toBeOnTheScreen();
    expect(await screen.findByTestId(`application.row.${applied.id}`)).toBeOnTheScreen();
    expect(screen.getByTestId('applications.tabs')).toBeOnTheScreen();
  });

  // Review of 6b83470 (bug 7): at 320 pt and large text the labels stay on one line, like the Search tabs.
  it('the part labels stay on one line and shrink a little instead of wrapping', async () => {
    await open();
    for (const label of ['Saved', 'Applied', 'Interviews']) {
      const text = within(screen.getByTestId('myjobs.segments')).getByText(label);
      expect(text).toHaveProp('numberOfLines', 1);
      expect(text).toHaveProp('adjustsFontSizeToFit', true);
    }
  });

  it('Saved shows the saved jobs', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('myjobs.segment.saved'));
    expect(screen.getByTestId('myjobs.segment.saved')).toBeSelected();
    expect(await screen.findByTestId('saved.screen')).toBeOnTheScreen();
    expect(await screen.findByTestId('job.card.s1')).toBeOnTheScreen();
    expect(screen.queryByTestId('applications.screen')).toBeNull();
    // The page footer moved to Profile → More (D36 item 1).
    expect(screen.queryByTestId('saved.appFooter')).toBeNull();
  });

  it('Interviews keeps only the applications at the interview stage, without the status tabs', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('myjobs.segment.interviews'));
    expect(await screen.findByTestId(`application.row.${interviewVirtual.id}`)).toBeOnTheScreen();
    expect(screen.getByTestId(`application.row.${accepted.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`application.row.${applied.id}`)).toBeNull();
    expect(screen.queryByTestId(`application.row.${offerSent.id}`)).toBeNull();
    expect(screen.queryByTestId(`application.row.${rejected.id}`)).toBeNull();
    expect(screen.queryByTestId('interviews.tabs')).toBeNull();
    expect(screen.getByTestId('interviews.count')).toHaveTextContent(/^2 interviews/);
  });

  // Client-eye review of e74ba69: "I have interviews waiting and nothing on that tab tells me". A small count on
  // Interviews: the invitations still waiting for an answer (an accepted one needs nothing).
  it('Interviews carries the number of invitations waiting for an answer', async () => {
    await open();
    const segment = await screen.findByTestId('myjobs.segment.interviews');
    expect(await within(segment).findByTestId('myjobs.segment.interviews.badge')).toHaveTextContent('1');
    expect(segment.props.accessibilityLabel).toBe('Interviews, 1 waiting for your answer');
  });

  it('no badge when no invitation is waiting', async () => {
    installApplicationsBackend({ apps: [applied, accepted] as never });
    await open();
    await screen.findByTestId(`application.row.${applied.id}`);
    expect(screen.queryByTestId('myjobs.segment.interviews.badge')).toBeNull();
    expect(screen.getByTestId('myjobs.segment.interviews').props.accessibilityLabel).toBe('Interviews');
  });

  it('Interviews with none says so', async () => {
    installApplicationsBackend({ apps: [applied] as never });
    await open();
    await fireEvent.press(screen.getByTestId('myjobs.segment.interviews'));
    expect(await screen.findByTestId('interviews.empty')).toHaveTextContent(/No interviews yet/);
  });

  // Review of 6b83470 (bug 3): Applied and Interviews shared one list instance, so a status tab picked in Applied
  // ("Rejected") still filtered Interviews: "2 interviews" over the "No interviews yet" empty state.
  it('a status tab picked in Applied does not filter Interviews', async () => {
    await open();
    await screen.findByTestId(`application.row.${applied.id}`);
    await fireEvent.press(screen.getByTestId('applications.tab.rejected'));
    await fireEvent.press(screen.getByTestId('myjobs.segment.interviews'));
    expect(await screen.findByTestId(`application.row.${interviewVirtual.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId('interviews.empty')).toBeNull();
  });

  // Review of 6b83470 (UX 6): links to My jobs (after a notification, "View in My jobs") name the Applied part, and it
  // opens even when the user last left My jobs on Saved.
  it('a link to the Applied part opens it even when Saved was left open', async () => {
    await startSignedIn('/applications?view=applied', 'myjobs.screen');
    await fireEvent.press(screen.getByTestId('myjobs.segment.saved'));
    expect(await screen.findByTestId('saved.screen')).toBeOnTheScreen();
    await act(async () => router.navigate('/'));
    await act(async () => router.navigate({ pathname: '/applications', params: { view: 'applied' } }));
    expect(await screen.findByTestId('applications.screen')).toBeOnTheScreen();
    expect(screen.getByTestId('myjobs.segment.applied')).toBeSelected();
  });

  it('a link can open a part directly (?view=saved), and /saved-jobs still works', async () => {
    await open();
    await act(async () => router.navigate({ pathname: '/applications', params: { view: 'saved' } }));
    expect(await screen.findByTestId('saved.screen')).toBeOnTheScreen();
    await act(async () => router.push('/saved-jobs'));
    expect(await screen.findAllByTestId('saved.screen')).not.toHaveLength(0);
  });
});

// Client 2026-12-21 (Naukri "hold and drag"): a sideways swipe on the list moves between the parts. In Applied the
// swipe moves the status tabs; past their ends it hands over to the parts.
describe('My jobs swipe', () => {
  const WIDTH = Dimensions.get('window').width;
  const swipe = (id: string, dx: number) =>
    act(() => {
      fireGestureHandler(getByGestureTestId(id), [
        { translationX: 0 },
        { translationX: dx },
        { translationX: dx },
      ]);
    });

  it('from Saved, a swipe to the left opens Applied', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('myjobs.segment.saved'));
    await screen.findByTestId('saved.screen');
    await swipe('myjobs.swipe', -WIDTH * 0.4);
    await waitFor(() => expect(screen.getByTestId('myjobs.segment.applied')).toBeSelected());
    expect(await screen.findByTestId('applications.screen')).toBeOnTheScreen();
  });

  it('in Applied, a swipe moves the status tabs; past the first one it opens Saved', async () => {
    await open();
    await screen.findByTestId(`application.row.${applied.id}`);
    await swipe('applications.swipe', -WIDTH * 0.4);
    await waitFor(() => expect(screen.getByTestId('applications.tab.applied')).toBeSelected());
    await swipe('applications.swipe', WIDTH * 0.4);
    await waitFor(() => expect(screen.getByTestId('applications.tab.all')).toBeSelected());
    await swipe('applications.swipe', WIDTH * 0.4);
    await waitFor(() => expect(screen.getByTestId('myjobs.segment.saved')).toBeSelected());
    expect(await screen.findByTestId('saved.screen')).toBeOnTheScreen();
  });

  it('a short swipe changes nothing', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('myjobs.segment.interviews'));
    await screen.findByTestId('interviews.screen');
    await swipe('myjobs.swipe', WIDTH * 0.1);
    // The runOnJS hop is a microtask in Jest; it has had its turn once the act above resolved. (No timer wait here:
    // Reanimated's Jest frame loop starves real timers while the snap-back spring settles.)
    await Promise.resolve();
    expect(screen.getByTestId('myjobs.segment.interviews')).toBeSelected();
    expect(screen.getByTestId('interviews.screen')).toBeOnTheScreen();
  });
});

describe('isInterviewStage', () => {
  it.each([
    ['InterviewScheduled', true],
    ['InterviewAccepted', true],
    ['InterviewRescheduled', true],
    ['RescheduleRequested', true],
    ['InterviewCompleted', true],
    ['NextRound', true],
    ['InterviewDeclined', false],
    ['Applied', false],
    ['OfferSent', false],
    ['Rejected', false],
  ])('%s → %s', (status, expected) => {
    expect(isInterviewStage(status)).toBe(expected);
  });
});
