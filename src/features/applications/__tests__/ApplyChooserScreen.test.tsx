import { onlineManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import * as Network from 'expo-network';
import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { delay, http, HttpResponse } from 'msw';
import { AccessibilityInfo, ScrollView, StyleSheet } from 'react-native';

import { haptic } from '@/lib/haptics';
import { applicantMe, applied, jobQuestions } from '@/test/fixtures/applications';
import { installApplicationsBackend } from '@/test/msw/applications';
import { API } from '@/test/msw/handlers';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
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

type JsonNode = { type?: string; props?: Record<string, unknown>; children?: unknown[] | null };
/** The rendered tree under the node with this testID (host JSON, so icons show their `name`). */
function subtree(testID: string): JsonNode[] {
  const all: JsonNode[] = [];
  let inside = false;
  const walk = (n: unknown, under: boolean) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach((c) => walk(c, under));
    const node = n as JsonNode;
    const here = under || node.props?.testID === testID;
    if (here) {
      inside = true;
      all.push(node);
    }
    node.children?.forEach((c) => walk(c, here));
  };
  walk(screen.toJSON(), false);
  return inside ? all : [];
}
const setup = (over: { jobs?: unknown[]; me?: unknown; apps?: unknown[] } = {}) => {
  const jobs = installJobsBackend({ jobs: (over.jobs ?? [job]) as never, me: over.me ?? applicantMe });
  const apps = installApplicationsBackend({ apps: (over.apps ?? []) as never });
  return { jobs, apps };
};

describe('Apply chooser: content (website wording)', () => {
  it('shows what you are applying for and the choice sentence', async () => {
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
    // Website apply.$jobId.index.tsx:87-90: the Verified badge sits beside the role in one wrapping row.
    const titleRow = screen.getByTestId('apply.job.titleRow');
    expect(StyleSheet.flatten(titleRow.props.style)).toMatchObject({
      flexDirection: 'row',
      flexWrap: 'wrap',
    });
    expect(within(titleRow).getByText('Radiology Technician')).toBeOnTheScreen();
    expect(within(titleRow).getByTestId('apply.job.verified')).toBeOnTheScreen();
    expect(screen.getByText('Choose one way to apply')).toBeOnTheScreen();
    expect(screen.getByText(/Use the structured form/)).toBeOnTheScreen();
    expect(screen.getByText(/not both for the same application/)).toBeOnTheScreen();
  });

  it('with a saved form CV: Edit & apply, Upload & apply, and Quick Apply in the sticky bar', async () => {
    setup();
    await open();
    expect(await screen.findByText('Structured form')).toBeOnTheScreen();
    expect(
      screen.getByText('15-step form that builds your professional CV and syncs to recruiters.'),
    ).toBeOnTheScreen();
    expect(within(screen.getByTestId('apply.choice.form')).getByText('Edit & apply')).toBeOnTheScreen();
    expect(screen.queryByTestId('apply.recommended')).not.toBeOnTheScreen();
    expect(screen.getByText('Upload CV')).toBeOnTheScreen();
    expect(
      screen.getByText("Submit a PDF or DOCX only. Your portal form CV won't be used for this application."),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('apply.choice.upload')).toBeEnabled();
    expect(screen.getAllByText('Quick Apply').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('One tap with your saved form CV')).toBeOnTheScreen();
    expect(screen.getByTestId('apply.quick')).toBeEnabled();
    // D32: the Quick Apply CTA is the sticky bar at the bottom (apply.quick.card keeps its testID), not the last card.
    const bar = screen.getByTestId('apply.quick.card');
    expect(bar.props.accessibilityRole).toBe('toolbar');
    expect(within(bar).getByTestId('apply.quick')).toBeOnTheScreen();
    expect(within(bar).getByText('One tap with your saved form CV')).toBeOnTheScreen();
    expect(within(screen.getByTestId('apply.screen.scroll')).queryByTestId('apply.quick')).toBeNull();
  });

  it('D32: the apply methods are pressable rows with an icon tile and a Recommended pill', async () => {
    setup({ me: noProfile });
    await open();
    const form = await screen.findByTestId('apply.choice.form');
    expect(form.props.accessibilityRole).toBe('button');
    expect(within(form).getByTestId('apply.choice.form.icon')).toBeOnTheScreen();
    expect(within(form).getByTestId('apply.recommended')).toHaveTextContent('Recommended');
    expect(within(form).getByText('Structured form')).toBeOnTheScreen();
    const upload = screen.getByTestId('apply.choice.upload');
    expect(upload).toBeDisabled();
    expect(within(upload).getByTestId('apply.choice.upload.icon')).toBeOnTheScreen();
    expect(within(upload).getByText('Upload & apply')).toBeOnTheScreen();
    // Applying-for row: a logo tile with the hospital's initials when there is no logo.
    expect(within(screen.getByTestId('apply.job')).getByTestId('apply.job.logo')).toBeOnTheScreen();
  });

  it('without a form CV: Start form is Recommended, CV upload is locked with the reason, Quick Apply is locked', async () => {
    setup({ me: noProfile });
    await open();
    expect(await screen.findByText('Structured form')).toBeOnTheScreen();
    expect(within(screen.getByTestId('apply.choice.form')).getByText('Start form')).toBeOnTheScreen();
    expect(screen.getByTestId('apply.recommended')).toHaveTextContent('Recommended');
    expect(
      screen.getByText('You must complete the structured form once before you can use CV upload.'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('apply.choice.upload')).toBeDisabled();
    expect(
      screen.getByText('Quick Apply unlocks after you complete the structured form once.'),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId('apply.quick')).not.toBeOnTheScreen();
  });

  it('a profile below 30 percent counts as no form CV', async () => {
    setup({ me: { ...applicantMe, profile: { ...applicantMe.profile, completeness: 29 } } });
    await open();
    expect(
      await screen.findByText('Quick Apply unlocks after you complete the structured form once.'),
    ).toBeOnTheScreen();
  });

  // D32 round 2: a row has one affordance (the CTA line, which is also its spoken name), not a link and a chevron;
  // the description wraps instead of being cut mid-sentence.
  it('a method row has its CTA line and no chevron, and its description is never cut', async () => {
    setup();
    await open();
    await screen.findByText('Structured form');
    for (const id of ['apply.choice.form', 'apply.choice.upload']) {
      const nodes = subtree(id);
      expect(nodes.length).toBeGreaterThan(0);
      const chevrons = nodes.filter((n) => JSON.stringify(n.props?.name ?? '').includes('chevron'));
      expect(chevrons).toHaveLength(0);
    }
    expect(
      screen.getByText("Submit a PDF or DOCX only. Your portal form CV won't be used for this application.")
        .props.numberOfLines,
    ).toBeUndefined();
    expect(within(screen.getByTestId('apply.choice.upload')).getByText('Upload & apply')).toBeOnTheScreen();
  });

  // Review D35 (#3): "Apply" four times on one screen hid which one was the real action. The bar's button says
  // "Quick Apply" with a bolt (website apply.$jobId.index.tsx:160), next to the sub-line; no second "Quick Apply" title.
  it('the Quick Apply bar: the 12-pt sub-line, then a "Quick Apply" button with a bolt', async () => {
    setup();
    await open();
    const text = await screen.findByTestId('apply.quick.text');
    expect(StyleSheet.flatten(text.props.style).flex).toBe(1);
    const subtitle = within(text).getByText('One tap with your saved form CV');
    expect(subtitle.props.numberOfLines).toBe(2);
    expect(StyleSheet.flatten(subtitle.props.style).fontSize).toBe(12);
    const bar = within(screen.getByTestId('apply.quick.card'));
    expect(bar.getAllByText('Quick Apply')).toHaveLength(1);
    expect(within(screen.getByTestId('apply.quick')).getByText('Quick Apply')).toBeOnTheScreen();
    expect(screen.getByTestId('apply.quick.icon')).toBeOnTheScreen();
    expect(bar.queryByText('Apply')).not.toBeOnTheScreen();
    // The button keeps its width; the text, not the button, gives way.
    expect(StyleSheet.flatten(screen.getByTestId('apply.quick.button').props.style).flexShrink).toBe(0);
  });

  // Client review 2026-12-12: the method rows looked flat; the website ChoiceCard is a raised card with a real button.
  it('each method is a raised card with a button-style CTA and an arrow; the recommended one has a brand ring', async () => {
    setup({ me: noProfile });
    await open();
    const form = StyleSheet.flatten((await screen.findByTestId('apply.choice.form')).props.style);
    expect(form).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      boxShadow: shadows.card,
      borderWidth: 2,
      borderColor: colors.brand,
    });
    const upload = StyleSheet.flatten(screen.getByTestId('apply.choice.upload').props.style);
    expect(upload).toMatchObject({
      borderRadius: radius.card,
      boxShadow: shadows.card,
      borderColor: colors.cardEdge,
    });
    const startForm = StyleSheet.flatten(screen.getByTestId('apply.choice.form.cta').props.style);
    expect(startForm.backgroundColor).toBe(colors.primary);
    expect(screen.getByTestId('apply.choice.form.cta.icon')).toBeOnTheScreen();
    const uploadCta = StyleSheet.flatten(screen.getByTestId('apply.choice.upload.cta').props.style);
    expect(uploadCta).toMatchObject({ backgroundColor: colors.surface, borderColor: colors.border });
    // Review D35 (#25): the CTAs had different widths; both span the text column, label centred.
    for (const cta of [startForm, uploadCta])
      expect(cta).toMatchObject({ alignSelf: 'stretch', justifyContent: 'center' });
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

  it('every button has a spoken label', async () => {
    setup();
    await open();
    await screen.findByText('Structured form');
    expect(screen.getByLabelText('Structured form, Edit & apply')).toBeOnTheScreen();
    expect(screen.getByLabelText('Upload CV, Upload & apply')).toBeOnTheScreen();
    expect(screen.getByLabelText('Quick Apply')).toBeOnTheScreen();
  });

  it('R3 #12: a method row speaks its title, the Recommended pill and the CTA; the description is the hint', async () => {
    setup({ me: noProfile });
    await open();
    const form = await screen.findByTestId('apply.choice.form');
    expect(form.props.accessibilityLabel).toBe('Structured form, Recommended, Start form');
    expect(form.props.accessibilityHint).toBe(
      '15-step form that builds your professional CV and syncs to recruiters.',
    );
    const upload = screen.getByTestId('apply.choice.upload');
    expect(upload.props.accessibilityLabel).toBe('Upload CV, Upload & apply');
    expect(upload.props.accessibilityHint).toBe(
      'You must complete the structured form once before you can use CV upload.',
    );
  });
});

describe('Apply chooser: already applied', () => {
  it('says so, with the job, and leads to My Applications', async () => {
    setup({ apps: [{ ...applied, jobId: 'job-1' }] });
    await open();
    expect(await screen.findByText('Already applied')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'You have already submitted an application for Radiology Technician at Seed Valley Care Centre.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Choose one way to apply')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('apply.applied.view'));
    expect(await screen.findByTestId('applications.screen')).toBeOnTheScreen();
  });

  it('when the list of applications cannot be loaded, applying stays possible (the server refuses a double apply)', async () => {
    setup();
    server.use(
      http.get(`${API}/api/applications`, () => HttpResponse.json({ error: 'boom' }, { status: 500 })),
    );
    await open();
    expect(await screen.findByText('Choose one way to apply')).toBeOnTheScreen();
  });
});

describe('Apply chooser: loading, offline, error, not found', () => {
  it('shows a skeleton while the job loads', async () => {
    setup();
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
    setup();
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
    expect(
      screen.queryByText('Quick Apply unlocks after you complete the structured form once.'),
    ).not.toBeOnTheScreen();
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
  it('applies with the saved profile, says "Application submitted!" and goes to My Applications', async () => {
    const { apps } = setup();
    await open();
    await fireEvent.press(await screen.findByTestId('apply.quick'));
    expect(await screen.findByText('Application submitted!')).toBeOnTheScreen();
    expect(await screen.findByTestId('applications.screen')).toBeOnTheScreen();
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
  it('the Quick Apply button becomes a progress bar, then a check, then My Applications', async () => {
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
    expect(await screen.findByTestId('applications.screen')).toBeOnTheScreen();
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
    await waitFor(() => expect(screen.getByTestId('applications.screen')).toBeOnTheScreen());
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
  it('are shown with the website sentence under them', async () => {
    setup({ jobs: [jobWithQuestions] });
    await open();
    expect(await screen.findByText('Answer these job-specific questions')).toBeOnTheScreen();
    expect(
      screen.getByText('Required for all application methods (form, upload, or quick apply).'),
    ).toBeOnTheScreen();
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
    await screen.findByTestId('applications.screen');
  });

  it('sends the answers: numbers as numbers, yes/no as true or false, empty optional ones left out', async () => {
    const { apps } = setup({ jobs: [jobWithQuestions] });
    await open();
    await fireEvent.changeText(await screen.findByTestId('apply.questions.q_modality'), '128-slice CT');
    await fireEvent.changeText(screen.getByTestId('apply.questions.q_scans'), '12');
    await fireEvent.press(screen.getByTestId('apply.questions.q_shift.option.1'));
    await fireEvent.press(screen.getByTestId('apply.questions.q_license.no'));
    await fireEvent.press(screen.getByTestId('apply.quick'));
    expect(await screen.findByTestId('applications.screen')).toBeOnTheScreen();
    expect(apps.bodies[0]).toMatchObject({
      customFieldResponses: { q_modality: '128-slice CT', q_scans: 12, q_shift: 'Evening', q_license: false },
    });
    expect((apps.bodies[0] as { customFieldResponses: object }).customFieldResponses).not.toHaveProperty(
      'q_notes',
    );
  });
});

describe('Structured form card', () => {
  it('opens the profile form for this job (website: the wizard in apply mode)', async () => {
    setup();
    await open();
    await fireEvent.press(await screen.findByTestId('apply.choice.form'));
    expect(await screen.findByTestId('apply.form.screen')).toBeOnTheScreen();
    expect(await screen.findByTestId('builder.screen')).toBeOnTheScreen();
    expect(screen.getByTestId('builder.applyingTo')).toHaveTextContent(/Radiology Technician/);
  });

  it('the form page leads back to the chooser', async () => {
    setup();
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
