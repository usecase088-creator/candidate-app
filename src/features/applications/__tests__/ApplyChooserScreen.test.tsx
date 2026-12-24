import { onlineManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import * as Network from 'expo-network';
import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { delay, http, HttpResponse } from 'msw';
import { AccessibilityInfo, ScrollView, StyleSheet } from 'react-native';

import { useFilterStore } from '@/features/jobs/filterStore';
import { haptic } from '@/lib/haptics';
import { applicantMe, applied, jobQuestions } from '@/test/fixtures/applications';
import { installApplicationsBackend } from '@/test/msw/applications';
import { API } from '@/test/msw/handlers';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { rootStackNames } from '@/test/routerState';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, radius, shadows } from '@/theme/tokens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
// The haptic engine is native: replaced the way JobRow.test does it, so the test can see what fired.
jest.mock('@/lib/haptics', () => ({ haptic: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

const job = makeJob({
  id: 'job-1',
  role: 'Radiology Technician',
  hospital: 'Seed Valley Care Centre',
  hospitalVerified: true,
  location: 'Bengaluru, Karnataka',
  city: 'Bengaluru',
});
const jobWithQuestions = { ...job, customApplicationFields: jobQuestions } as typeof job;
const noProfile = {
  id: 'c1',
  name: 'Test Candidate',
  email: 'candidate@apronhanger.test',
  cvSource: null,
  profile: null,
};

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
  jest.mocked(haptic).mockClear();
});
afterEach(() => {
  jest
    .mocked(Network.getNetworkStateAsync)
    .mockResolvedValue({ isConnected: true, isInternetReachable: true } as never);
  onlineManager.setOnline(true);
});

const open = (id = 'job-1') => startSignedIn(`/apply/${id}`, 'apply.screen');

const setup = (over: { jobs?: unknown[]; me?: unknown; apps?: unknown[] } = {}) => {
  const jobs = installJobsBackend({ jobs: (over.jobs ?? [job]) as never, me: over.me ?? applicantMe });
  const apps = installApplicationsBackend({ apps: (over.apps ?? []) as never });
  return { jobs, apps };
};

// D36 item 13 (client approved): one simple Apply. With a profile: one main button "Apply with my profile", a smaller
// "Use a different CV", then the job questions. Without one: the form is the only way (the website locks CV upload
// until the form is done once), so the screen offers "Start form". The website's three method cards and long
// explanations are gone.
describe('Apply chooser: one simple Apply (D36 item 13)', () => {
  it('shows what you are applying for', async () => {
    setup();
    await open();
    expect(await screen.findByText('Applying for')).toBeOnTheScreen();
    const card = within(screen.getByTestId('apply.job'));
    expect(card.getByText('Radiology Technician')).toBeOnTheScreen();
    expect(card.getByText('Verified Hospital')).toBeOnTheScreen();
    // Rounds 2-3: the place wraps with the hospital's last word and stays whole ("Karnataka" was left alone).
    expect(card.getByText(/Seed Valley Care Centre/).props.children).toBe(
      'Seed Valley Care Centre ·\u00A0Bengaluru, Karnataka',
    );
    const titleRow = screen.getByTestId('apply.job.titleRow');
    expect(StyleSheet.flatten(titleRow.props.style)).toMatchObject({
      flexDirection: 'row',
      flexWrap: 'wrap',
    });
    expect(within(titleRow).getByTestId('apply.job.verified')).toBeOnTheScreen();
  });

  it('with a profile: "Apply with my profile", then a smaller "Use a different CV", both in the sticky bar', async () => {
    setup();
    await open();
    const bar = within(await screen.findByTestId('apply.quick.card'));
    const main = bar.getByTestId('apply.quick');
    expect(main).toHaveTextContent('Apply with my profile');
    expect(main.props.accessibilityLabel).toBe('Apply with my profile');
    expect(main).toBeEnabled();
    expect(bar.getByTestId('apply.quick.icon')).toBeOnTheScreen();
    const other = bar.getByTestId('apply.choice.upload');
    expect(other).toHaveTextContent('Use a different CV');
    expect(other.props.accessibilityLabel).toBe('Use a different CV');
    // The main action is the filled one; the other is a quiet text button under it.
    expect(StyleSheet.flatten(main.props.style).backgroundColor).toBe(colors.primary);
    expect(StyleSheet.flatten(other.props.style).backgroundColor).toBe('transparent');
    expect(bar.getByTestId('apply.bar.stack')).toBeOnTheScreen();
    expect(within(screen.getByTestId('apply.screen.scroll')).queryByTestId('apply.quick')).toBeNull();
  });

  it('the website method cards and long explanations are gone', async () => {
    setup();
    await open();
    await screen.findByTestId('apply.quick');
    for (const text of [
      'Choose one way to apply',
      'Structured form',
      '15-step form that builds your professional CV and syncs to recruiters.',
      "Submit a PDF or DOCX only. Your portal form CV won't be used for this application.",
      'One tap with your saved form CV',
    ]) {
      expect(screen.queryByText(text)).not.toBeOnTheScreen();
    }
    expect(screen.queryByTestId('apply.choice.form')).toBeNull();
    expect(screen.queryByTestId('apply.recommended')).toBeNull();
  });

  // Phone check 2026-12-20: with a profile the screen was mostly empty between the job and the buttons. A short card
  // says what the hospital gets (the saved profile), with a way to fix it first.
  it('with a profile: "Sent with your application" shows the profile in short, and "Edit profile" opens it', async () => {
    setup();
    await open();
    const summary = within(await screen.findByTestId('apply.summary'));
    expect(summary.getByText('Sent with your application')).toBeOnTheScreen();
    expect(summary.getByText('Demo Applicant')).toBeOnTheScreen();
    expect(summary.getByText('General Medicine · 6 yrs experience')).toBeOnTheScreen();
    expect(summary.getByText('Kolkata, West Bengal')).toBeOnTheScreen();
    // Font scale 2.0 on the phone: the address broke into three pieces; it stays on one line, shortened in the middle.
    const email = summary.getByText('applicant@apronhanger.test');
    expect(email).toHaveProp('numberOfLines', 1);
    expect(email).toHaveProp('ellipsizeMode', 'middle');
    expect(summary.getByText('9876500088')).toBeOnTheScreen();
    await fireEvent.press(summary.getByTestId('apply.summary.edit'));
    expect(screen).toHavePathname('/my-profile');
  });

  it('"Use a different CV" opens the CV upload for this job', async () => {
    setup();
    await open();
    await fireEvent.press(await screen.findByTestId('apply.choice.upload'));
    expect(await screen.findByTestId('apply.upload.screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/apply/job-1/upload');
  });

  it('without a profile: "Start form" is the one action, with a short reason; no Quick Apply, no CV upload', async () => {
    setup({ me: noProfile });
    await open();
    const bar = within(await screen.findByTestId('apply.start.card'));
    expect(bar.getByTestId('apply.choice.form')).toHaveTextContent('Start form');
    expect(
      screen.getByText('Fill in your profile once. After that you can apply with one tap.'),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId('apply.quick')).toBeNull();
    expect(screen.queryByTestId('apply.choice.upload')).toBeNull();
  });

  it('a profile below 30 percent counts as no profile', async () => {
    setup({ me: { ...applicantMe, profile: { ...applicantMe.profile, completeness: 29 } } });
    await open();
    expect(await screen.findByTestId('apply.choice.form')).toBeOnTheScreen();
    expect(screen.queryByTestId('apply.quick')).toBeNull();
  });

  it('"Applying for" is a white bordered card with the label in small capitals (website)', async () => {
    setup();
    await open();
    const card = StyleSheet.flatten((await screen.findByTestId('apply.job')).props.style);
    expect(card).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      boxShadow: shadows.card,
    });
    expect(StyleSheet.flatten(screen.getByText('Applying for').props.style).textTransform).toBe('uppercase');
  });
});

describe('Apply chooser: already applied', () => {
  // Review of 6b83470 (UX 6): the button names My jobs and opens its Applied part.
  it('says so, with the job, and leads to My jobs → Applied ("View in My jobs")', async () => {
    setup({ apps: [{ ...applied, jobId: 'job-1' }] });
    await open();
    expect(await screen.findByText('Already applied')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'You have already submitted an application for Radiology Technician at Seed Valley Care Centre.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId('apply.quick')).not.toBeOnTheScreen();
    expect(screen.getByTestId('apply.applied.view')).toHaveTextContent('View in My jobs');
    await fireEvent.press(screen.getByTestId('apply.applied.view'));
    expect(await screen.findByTestId('applications.screen')).toBeOnTheScreen();
    expect(screen.getByTestId('myjobs.segment.applied')).toBeSelected();
  });

  it('when the list of applications cannot be loaded, applying stays possible (the server refuses a double apply)', async () => {
    setup();
    server.use(
      http.get(`${API}/api/applications`, () => HttpResponse.json({ error: 'boom' }, { status: 500 })),
    );
    await open();
    expect(await screen.findByTestId('apply.quick')).toBeOnTheScreen();
  });
});

describe('Apply chooser: loading, offline, error, not found', () => {
  it('shows a skeleton while the job loads', async () => {
    // Not in the list cache (deep link): the details request is the only source, so the skeleton shows.
    setup({ jobs: [] });
    server.use(
      http.get(`${API}/api/jobs/:id`, async () => {
        await delay(300);
        return HttpResponse.json(job);
      }),
    );
    await open();
    expect(screen.getByTestId('apply.loading')).toBeOnTheScreen();
    expect(await screen.findByText('Applying for')).toBeOnTheScreen();
  });

  it('an unknown job says "Job not found" and leads back to the jobs', async () => {
    setup({ jobs: [] });
    await open('missing');
    expect(await screen.findByText('Job not found')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('apply.notfound.browse'));
    expect(await screen.findByTestId('home.screen')).toBeOnTheScreen();
  });

  it('a server error shows Try Again, and Try Again loads the job', async () => {
    setup({ jobs: [] });
    let calls = 0;
    server.use(
      http.get(`${API}/api/jobs/:id`, () =>
        ++calls === 1 ? HttpResponse.json({ error: 'boom' }, { status: 500 }) : HttpResponse.json(job),
      ),
    );
    await open();
    expect(await screen.findByTestId('apply.error')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Try Again'));
    expect(await screen.findByText('Applying for')).toBeOnTheScreen();
  });

  it('a candidate row that cannot be loaded is an error too, not a wrongly locked screen', async () => {
    setup();
    server.use(
      http.get(`${API}/api/candidates/me`, () => HttpResponse.json({ error: 'boom' }, { status: 500 })),
    );
    await open();
    expect(await screen.findByTestId('apply.error')).toBeOnTheScreen();
    expect(screen.queryByTestId('apply.choice.form')).not.toBeOnTheScreen();
  });

  it('offline: a clear message instead of a spinner for ever', async () => {
    jest
      .mocked(Network.getNetworkStateAsync)
      .mockResolvedValue({ isConnected: false, isInternetReachable: false } as never);
    setup();
    await open();
    await act(async () => onlineManager.setOnline(false));
    expect(await screen.findByTestId('apply.offline')).toBeOnTheScreen();
  });
});

describe('Quick Apply', () => {
  // D36 item 7 (client, like Naukri): after applying the user lands on Search with the search he had chosen, and keeps
  // applying from there. The toast links to the new application.
  it('after applying: Search keeps the chosen search, and the toast "View" opens the new application', async () => {
    setup();
    await open();
    useFilterStore.getState().setQuery('Radiology');
    await fireEvent.press(await screen.findByTestId('apply.quick'));
    expect(await screen.findByTestId('search.screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/search');
    expect(useFilterStore.getState().query).toBe('Radiology');
    await fireEvent.press(screen.getByTestId('toast.action'));
    expect(screen).toHavePathname('/application/new-1');
  }, 20_000);

  // Review of e74ba69 (bug 2): "View" tapped in the 0.6 s before Search opens used to show the application, then the
  // timer pulled it away to Search. Now "View" wins: the application opens over Search, so Back lands on Search.
  it('"View" tapped before Search opens: the application stays, and Back goes to Search', async () => {
    setup();
    await open();
    await fireEvent.press(await screen.findByTestId('apply.quick'));
    await fireEvent.press(await screen.findByTestId('toast.action'));
    expect(await screen.findByTestId('application.screen')).toBeOnTheScreen();
    // Past the 0.6 s check-mark wait (the router's test renderer runs on fake timers).
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen).toHavePathname('/application/new-1');
    await act(async () => router.back());
    expect(screen).toHavePathname('/search');
  }, 60_000);

  // Review of 6b83470 (bug 1): `navigate('/search')` from the apply screen pushed a second copy of the tabs over the
  // job and apply screens, so Back reopened them. After applying, the apply and job screens close.
  it('after applying, the apply and job screens close: one tabs screen, nothing to go back to', async () => {
    setup();
    const app = await startSignedIn('/job/job-1', 'job.screen');
    await act(async () => router.push('/apply/job-1'));
    await fireEvent.press(await screen.findByTestId('apply.quick'));
    expect(await screen.findByTestId('search.screen')).toBeOnTheScreen();
    await waitFor(() => expect(rootStackNames(app)).toEqual(['(tabs)']));
  }, 20_000);

  it('applies with the saved profile, says "Application submitted!" and goes to Search (D36 item 7)', async () => {
    const { apps } = setup();
    await open();
    await fireEvent.press(await screen.findByTestId('apply.quick'));
    expect(await screen.findByText('Application submitted!')).toBeOnTheScreen();
    expect(await screen.findByTestId('search.screen')).toBeOnTheScreen();
    // D32: medium impact when the primary action lands, success notification on the outcome.
    expect(haptic).toHaveBeenCalledWith('medium');
    // R3 #7: one success haptic (the toast's), not two.
    expect(jest.mocked(haptic).mock.calls.filter(([k]) => k === 'success')).toHaveLength(1);
    expect(apps.bodies[0]).toMatchObject({
      jobId: 'job-1',
      cvSource: 'form',
      profile: { name: 'Demo Applicant', completeness: 94, futureFlag: { keep: 'me' } },
    });
    expect(apps.bodies[0]).not.toHaveProperty('customFieldResponses');
  });

  // Button to progress (client list 2026-12-18), as Upload & apply and Accept already do: while the request runs the
  // button becomes a sweeping bar, then a check, then My Applications opens.
  it('the Quick Apply button becomes a progress bar, then a check, then Search (D36 item 7)', async () => {
    const { apps } = setup();
    server.use(
      http.post(`${API}/api/applications`, async ({ request }) => {
        apps.bodies.push(await request.json());
        await delay(300);
        return HttpResponse.json({ ...applied, jobId: 'job-1' }, { status: 201 });
      }),
    );
    await open();
    await fireEvent.press(await screen.findByTestId('apply.quick'));
    expect(await screen.findByTestId('apply.quick.progress.sweep')).toBeOnTheScreen();
    expect(await screen.findByTestId('apply.quick.success')).toBeOnTheScreen();
    // The refreshed applications now hold this job: the chooser must not swap to the "Already applied" page.
    expect(screen.queryByTestId('apply.applied')).toBeNull();
    expect(await screen.findByTestId('search.screen')).toBeOnTheScreen();
  });

  it('shows "Submitting…" and ignores a second tap while the request runs', async () => {
    const { apps } = setup();
    server.use(
      http.post(`${API}/api/applications`, async ({ request }) => {
        apps.bodies.push(await request.json());
        await delay(300);
        return HttpResponse.json({ ...applied, jobId: 'job-1' }, { status: 201 });
      }),
    );
    await open();
    const button = await screen.findByTestId('apply.quick');
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(await within(screen.getByTestId('apply.quick')).findByText('Submitting…')).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByTestId('search.screen')).toBeOnTheScreen());
    expect(apps.bodies).toHaveLength(1);
  });

  it('a server refusal shows its reason, stays on the screen and lets the user try again', async () => {
    setup();
    server.use(
      http.post(`${API}/api/applications`, () =>
        HttpResponse.json({ error: 'This job is no longer accepting applications' }, { status: 400 }),
      ),
    );
    await open();
    await fireEvent.press(await screen.findByTestId('apply.quick'));
    expect(await screen.findByText('This job is no longer accepting applications')).toBeOnTheScreen();
    expect(screen.getByTestId('apply.screen')).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByTestId('apply.quick')).toBeEnabled());
  });

  it('a server error says "Failed to submit application"', async () => {
    setup();
    server.use(
      http.post(`${API}/api/applications`, () =>
        HttpResponse.json({ error: 'Prisma exploded' }, { status: 500 }),
      ),
    );
    await open();
    await fireEvent.press(await screen.findByTestId('apply.quick'));
    expect(await screen.findByText('Failed to submit application')).toBeOnTheScreen();
    expect(screen.queryByText('Prisma exploded')).not.toBeOnTheScreen();
  });

  it('"already applied" from the server turns the screen into the Already applied page', async () => {
    const { apps } = setup();
    server.use(
      http.post(`${API}/api/applications`, () => {
        apps.apps.unshift({ ...applied, jobId: 'job-1' });
        return HttpResponse.json({ error: 'You have already applied to this job' }, { status: 409 });
      }),
    );
    await open();
    await fireEvent.press(await screen.findByTestId('apply.quick'));
    expect(await screen.findByText('Already applied')).toBeOnTheScreen();
  });
});

describe('Job questions on the chooser', () => {
  it('are shown under "Applying for" (D36 item 13: without the long website sentence)', async () => {
    setup({ jobs: [jobWithQuestions] });
    await open();
    expect(await screen.findByText('Answer these job-specific questions')).toBeOnTheScreen();
    expect(screen.queryByText(/Required for all application methods/)).not.toBeOnTheScreen();
  });

  it('without a profile the questions are asked in the form, not here', async () => {
    setup({ jobs: [jobWithQuestions], me: noProfile });
    await open();
    await screen.findByTestId('apply.choice.form');
    expect(screen.queryByText('Answer these job-specific questions')).not.toBeOnTheScreen();
  });

  it('Quick Apply is refused until the required ones are answered, with the website message and no request', async () => {
    const { apps } = setup({ jobs: [jobWithQuestions] });
    await open();
    await fireEvent.press(await screen.findByTestId('apply.quick'));
    // D32: one error placement, under the field it belongs to (no toast, no summary line under the form).
    expect(await screen.findByTestId('apply.questions.q_modality.error')).toHaveTextContent(
      '"Which imaging machines have you operated?" is required',
    );
    expect(screen.getAllByText('"Which imaging machines have you operated?" is required')).toHaveLength(1);
    expect(apps.calls).not.toContain('POST /api/applications');
    await fireEvent.changeText(screen.getByTestId('apply.questions.q_modality'), '128-slice CT');
    expect(screen.queryByTestId('apply.questions.q_modality.error')).toBeNull();
    await fireEvent.press(screen.getByTestId('apply.quick'));
    expect(await screen.findByTestId('apply.questions.q_scans.error')).toHaveTextContent(
      '"Scans you handle per day" is required',
    );
  });

  it('R3 #1: a refused Quick Apply scrolls the field into view, speaks the message and buzzes "error", not "medium"', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    const scrollTo = jest.mocked(ScrollView.prototype.scrollTo);
    setup({ jobs: [jobWithQuestions] });
    await open();
    await screen.findByTestId('apply.questions');
    const layout = (y: number) => ({ nativeEvent: { layout: { x: 0, y, width: 300, height: 60 } } });
    await fireEvent(screen.getByTestId('apply.questions.group'), 'layout', layout(500));
    await fireEvent(screen.getByTestId('apply.questions.q_modality.block'), 'layout', layout(80));
    scrollTo.mockClear();
    jest.mocked(haptic).mockClear();
    await fireEvent.press(screen.getByTestId('apply.quick'));
    const message = '"Which imaging machines have you operated?" is required';
    expect(await screen.findByTestId('apply.questions.q_modality.error')).toHaveTextContent(message);
    expect(scrollTo).toHaveBeenCalledWith({ y: 500 + 80 - 16, animated: true });
    await waitFor(() => expect(announce).toHaveBeenCalledWith(message));
    expect(haptic).toHaveBeenCalledWith('error');
    expect(haptic).not.toHaveBeenCalledWith('medium');
    // A second refused tap with the same message is spoken again (the field's own effect would stay silent).
    // A moment later: announce() says one message once per second (a toast and an inline box often repeat it).
    const later = Date.now() + 5000;
    const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
    announce.mockClear();
    await fireEvent.press(screen.getByTestId('apply.quick'));
    clock.mockRestore();
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith(message);
  });

  it('R3 #12: the chips report "disabled" while Quick Apply runs', async () => {
    setup({ jobs: [jobWithQuestions] });
    server.use(
      http.post(`${API}/api/applications`, async () => {
        await delay(300);
        return HttpResponse.json({ ...applied, jobId: 'job-1' }, { status: 201 });
      }),
    );
    await open();
    await fireEvent.changeText(await screen.findByTestId('apply.questions.q_modality'), '128-slice CT');
    await fireEvent.changeText(screen.getByTestId('apply.questions.q_scans'), '12');
    await fireEvent.press(screen.getByTestId('apply.questions.q_shift.option.1'));
    await fireEvent.press(screen.getByTestId('apply.questions.q_license.no'));
    expect(screen.getByTestId('apply.questions.q_license.yes')).toBeEnabled();
    await fireEvent.press(screen.getByTestId('apply.quick'));
    await waitFor(() => expect(screen.getByTestId('apply.questions.q_license.yes')).toBeDisabled());
    expect(screen.getByTestId('apply.questions.q_shift.option.0')).toBeDisabled();
    await screen.findByTestId('search.screen');
  });

  it('sends the answers: numbers as numbers, yes/no as true or false, empty optional ones left out', async () => {
    const { apps } = setup({ jobs: [jobWithQuestions] });
    await open();
    await fireEvent.changeText(await screen.findByTestId('apply.questions.q_modality'), '128-slice CT');
    await fireEvent.changeText(screen.getByTestId('apply.questions.q_scans'), '12');
    await fireEvent.press(screen.getByTestId('apply.questions.q_shift.option.1'));
    await fireEvent.press(screen.getByTestId('apply.questions.q_license.no'));
    await fireEvent.press(screen.getByTestId('apply.quick'));
    expect(await screen.findByTestId('search.screen')).toBeOnTheScreen();
    expect(apps.bodies[0]).toMatchObject({
      customFieldResponses: { q_modality: '128-slice CT', q_scans: 12, q_shift: 'Evening', q_license: false },
    });
    expect((apps.bodies[0] as { customFieldResponses: object }).customFieldResponses).not.toHaveProperty(
      'q_notes',
    );
  });
});

describe('Start form (no profile yet)', () => {
  it('opens the profile form for this job (website: the wizard in apply mode)', async () => {
    setup({ me: noProfile });
    await open();
    await fireEvent.press(await screen.findByTestId('apply.choice.form'));
    expect(await screen.findByTestId('apply.form.screen')).toBeOnTheScreen();
    expect(await screen.findByTestId('builder.screen')).toBeOnTheScreen();
    expect(screen.getByTestId('builder.applyingTo')).toHaveTextContent(/Radiology Technician/);
  });

  it('the form page leads back to the chooser', async () => {
    setup({ me: noProfile });
    await open();
    await fireEvent.press(await screen.findByTestId('apply.choice.form'));
    await screen.findByTestId('apply.form.screen');
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    await act(async () => router.back());
    expect(await screen.findByTestId('apply.screen')).toBeOnTheScreen();
  });
});

describe('Entry from the job page and sign-out', () => {
  it('Apply Now on the job page opens the chooser for that job', async () => {
    setup();
    await startSignedIn('/job/job-1', 'job.screen');
    await fireEvent.press(await screen.findByTestId('job.apply'));
    expect(await screen.findByTestId('apply.screen')).toBeOnTheScreen();
    expect(await screen.findByText('Radiology Technician')).toBeOnTheScreen();
  });
});
