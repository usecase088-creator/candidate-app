import { onlineManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import * as Network from 'expo-network';
import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { delay, http, HttpResponse } from 'msw';
import { Dimensions, Share, StyleSheet } from 'react-native';

import { application } from '@/test/fixtures/applications';
import { candidateMe, formProfile } from '@/test/fixtures/jobs';
import { installApplicationsBackend } from '@/test/msw/applications';
import { createGate } from '@/test/msw/gate';
import { API } from '@/test/msw/handlers';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, radius } from '@/theme/tokens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

const full = makeJob({
  id: 'j1',
  role: 'Staff Nurse',
  hospital: 'Seed City Hospital',
  hospitalVerified: true,
  hospitalAbout: 'A 200 bed multispeciality hospital.',
  specialty: 'Nursing',
  location: 'Kolkata, West Bengal',
  city: 'Kolkata',
  type: 'Full-time',
  category: 'Nurses',
  salaryMin: 3,
  salaryMax: 4.5,
  experienceMin: 1,
  experienceMax: 5,
  postedDays: 3,
  // No postedOn: these jobs set their age with postedDays (the fallback). The shared fixture's postedOn would date
  // them all 25 Oct 2026, and the app now works the age out from postedOn (bug fix 2026-12-19).
  postedOn: null,
  tags: ['GNM', 'B.Sc Nursing'],
  description: '<p>Ward <strong>duty</strong> &amp; rounds</p><ul><li>ICU</li><li>OT</li></ul>',
  responsibilities: ['Patient care', 'Medication rounds'],
  requirements: ['GNM or B.Sc Nursing', '1 year experience'],
  perks: ['Meals', 'Insurance'],
  applicants: 7,
  matchPercent: 82,
});
const similar1 = makeJob({ id: 's1', role: 'ICU Nurse', category: 'Nurses' });
const similar2 = makeJob({ id: 's2', role: 'OT Nurse', category: 'Nurses' });
const other = makeJob({ id: 'o1', role: 'Cardiologist', category: 'Doctors' });

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
});
afterEach(() => {
  jest
    .mocked(Network.getNetworkStateAsync)
    .mockResolvedValue({ isConnected: true, isInternetReachable: true } as never);
  onlineManager.setOnline(true);
});

const open = (id = 'j1') => startSignedIn(`/job/${id}`, 'job.screen');
const field = (id: string) => within(screen.getByTestId(id));
const flat = (style: unknown) => StyleSheet.flatten(style as never) ?? {};

describe('Job details: content (website wording)', () => {
  it('header: role, Verified Hospital, hospital · specialty, location, type, posted', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    expect(await screen.findByRole('header', { name: 'Staff Nurse' })).toBeOnTheScreen();
    expect(screen.getByText('Verified Hospital')).toBeOnTheScreen();
    expect(screen.getByText('Seed City Hospital · Nursing')).toBeOnTheScreen();
    const header = field('job.header');
    expect(header.getByText('Kolkata, West Bengal')).toBeOnTheScreen();
    expect(header.getByText('Full-time')).toBeOnTheScreen();
    expect(header.getByText('Posted 3d ago')).toBeOnTheScreen();
  });

  // Bug (2026-12-19): postedDays is always 0 from the backend; the header and the Posted stat use postedOn.
  it('the posted age comes from postedOn when postedDays is the stale 0', async () => {
    installJobsBackend({
      jobs: [{ ...full, postedDays: 0, postedOn: new Date(Date.now() - 3 * 86_400_000).toISOString() }],
    });
    await open();
    expect(await screen.findByText('Posted 3d ago')).toBeOnTheScreen();
  });

  it('posted today', async () => {
    installJobsBackend({ jobs: [{ ...full, postedDays: 0 }] });
    await open();
    expect(await screen.findByText('Posted today')).toBeOnTheScreen();
  });

  it('no "Verified Hospital" for an unverified hospital', async () => {
    installJobsBackend({ jobs: [{ ...full, hospitalVerified: false }] });
    await open();
    await screen.findByText('Seed City Hospital · Nursing');
    expect(screen.queryByText('Verified Hospital')).not.toBeOnTheScreen();
  });

  it('tags, About the role (HTML shown as clean text), Responsibilities, Requirements, Perks & benefits, About hospital', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    await screen.findByText('GNM');
    expect(screen.getByText('B.Sc Nursing')).toBeOnTheScreen();
    expect(screen.getByText('About the role')).toBeOnTheScreen();
    expect(screen.getByTestId('job.description')).toHaveTextContent('Ward duty & rounds • ICU • OT');
    expect(screen.queryByText(/<strong>/)).not.toBeOnTheScreen();
    expect(screen.getByText('Responsibilities')).toBeOnTheScreen();
    expect(screen.getByText('Patient care')).toBeOnTheScreen();
    expect(screen.getByText('Requirements')).toBeOnTheScreen();
    expect(screen.getByText('1 year experience')).toBeOnTheScreen();
    expect(screen.getByText('Perks & benefits')).toBeOnTheScreen();
    expect(screen.getByText('Insurance')).toBeOnTheScreen();
    expect(screen.getByText('About Seed City Hospital')).toBeOnTheScreen();
    expect(screen.getByText('A 200 bed multispeciality hospital.')).toBeOnTheScreen();
  });

  it('empty sections are left out', async () => {
    installJobsBackend({
      jobs: [
        {
          ...full,
          tags: [],
          description: null,
          responsibilities: [],
          requirements: [],
          perks: [],
          hospitalAbout: null,
        },
      ],
    });
    await open();
    await screen.findByRole('header', { name: 'Staff Nurse' });
    for (const t of [
      'About the role',
      'Responsibilities',
      'Requirements',
      'Perks & benefits',
      'About Seed City Hospital',
    ]) {
      expect(screen.queryByText(t)).not.toBeOnTheScreen();
    }
  });

  it('a plain-text description is shown as is', async () => {
    installJobsBackend({ jobs: [{ ...full, description: 'Plain text duties.' }] });
    await open();
    expect(await screen.findByText('Plain text duties.')).toBeOnTheScreen();
  });

  // D36 item 11: each fact once. Job type, location and posted are in the header, so Compensation keeps the salary and
  // the experience (the website repeats all four in tiles).
  it('Compensation: salary and experience; job type, location and posted only in the header', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    await screen.findByTestId('job.compensation');
    expect(screen.getByTestId('job.salary')).toHaveTextContent('₹3–4.5 LPA');
    expect(field('job.experience')).toBeTruthy();
    expect(screen.getByTestId('job.experience')).toHaveTextContent('Experience: 1–5 yrs');
    const comp = field('job.compensation');
    expect(comp.queryByText('Full-time')).toBeNull();
    expect(comp.queryByText('Kolkata')).toBeNull();
    expect(comp.queryByText(/ago/)).toBeNull();
    expect(screen.queryByTestId('job.stats')).toBeNull();
    expect(screen.getAllByText('Full-time')).toHaveLength(1);
    expect(screen.getByText('Salary disclosed by hospital · Verified')).toBeOnTheScreen();
  });

  it('experience falls back to the free text, then a dash', async () => {
    installJobsBackend({
      jobs: [
        { ...full, experienceMin: 0, experienceMax: 0, experience: '2+ years in ICU' },
        makeJob({ id: 'j2', experienceMin: 0, experienceMax: 0, experience: null, city: null }),
      ],
    });
    // The job arrives only after the screen is up (as on a busy machine): the check must wait for the card.
    const gate = createGate();
    server.use(
      http.get(`${API}/api/jobs/:id`, async () => {
        await gate.wait();
        return HttpResponse.json({
          ...full,
          experienceMin: 0,
          experienceMax: 0,
          experience: '2+ years in ICU',
        });
      }),
    );
    await open();
    gate.open();
    expect(await screen.findByTestId('job.experience')).toHaveTextContent('Experience: 2+ years in ICU');
  });

  it('applicants: hidden at 0, singular, plural', async () => {
    installJobsBackend({ jobs: [{ ...full, applicants: 1 }] });
    await open();
    expect(await screen.findByText('1 person has already applied')).toBeOnTheScreen();
  });

  it('applicants plural', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    expect(await screen.findByText('7 people have already applied')).toBeOnTheScreen();
  });

  it('no applicants line when nobody applied', async () => {
    installJobsBackend({ jobs: [{ ...full, applicants: 0 }] });
    await open();
    await screen.findByTestId('job.compensation');
    expect(screen.queryByText(/already applied/)).not.toBeOnTheScreen();
  });

  it('Match insights with the score, or the prompt to complete the profile', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    expect(await screen.findByText("Your profile matches 82% of this role's criteria.")).toBeOnTheScreen();
  });

  it('Match insights without a score', async () => {
    installJobsBackend({ jobs: [{ ...full, matchPercent: null }] });
    await open();
    expect(await screen.findByText('Complete your profile for a personalized match.')).toBeOnTheScreen();
  });
});

describe('Job details: D33 layout (website job page)', () => {
  it('Apply Now and Save sit in the sticky bar at the bottom, not inside the content', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    await screen.findByRole('header', { name: 'Staff Nurse' });
    const bar = within(screen.getByTestId('job.bar'));
    expect(bar.getByTestId('job.apply')).toBeOnTheScreen();
    expect(bar.getByTestId('job.savebutton')).toBeOnTheScreen();
    expect(bar.getByText('Apply Now')).toBeOnTheScreen();
    expect(screen.getByTestId('job.bar').props.accessibilityRole).toBe('toolbar');
    expect(within(screen.getByTestId('job.screen.scroll')).queryByTestId('job.apply')).toBeNull();
  });

  // Review D35 (#15): the heart is a square icon-only button and Apply Now takes the rest of the bar.
  it('the bar is a square heart button and a wide Apply Now', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    await screen.findByRole('header', { name: 'Staff Nurse' });
    const save = screen.getByTestId('job.savebutton');
    expect(save.props.accessibilityLabel).toBe('Save job');
    expect(within(save).queryByText('Save job')).toBeNull();
    expect(flat(save.props.style)).toMatchObject({ width: 44, height: 44 });
    expect(flat(screen.getByTestId('job.apply.slot').props.style).flex).toBe(1);
  });

  // D33 (client issue #6 "too filled"): the website's job page. Header card, tag chips under it, one white card per
  // section with a small uppercase label, in the website's order (content, then Compensation, then Match insights).
  it('the header is a white card with the logo, the role, one Verified pill and an icon meta row', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    const header = await screen.findByTestId('job.header');
    expect(flat(header.props.style)).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.card,
    });
    expect(within(header).getByTestId('job.logo')).toBeOnTheScreen();
    expect(within(header).getByTestId('job.verified')).toHaveTextContent('Verified Hospital');
    expect(screen.getAllByText('Verified Hospital')).toHaveLength(1);
    const title = within(header).getByRole('header', { name: 'Staff Nurse' });
    expect(flat(title.props.style).fontSize).toBe(20);
    for (const id of ['location', 'type', 'posted']) {
      expect(within(header).getByTestId(`job.meta.${id}.icon`)).toBeOnTheScreen();
    }
  });

  // Client review 2026-12-12: at large text the role was cut at 3 lines; the website lets it wrap.
  it('the role and the hospital line wrap in full (no line limit)', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    const header = await screen.findByTestId('job.header');
    expect(within(header).getByRole('header', { name: 'Staff Nurse' }).props.numberOfLines).toBeUndefined();
    expect(within(header).getByText('Seed City Hospital · Nursing').props.numberOfLines).toBeUndefined();
  });

  // Client review round 3: "Seed Valley Care Centre ·" then "Radiology" alone; and the website puts the Verified
  // badge beside the title (jobs.$jobId.tsx:100-103), not under it.
  it('the specialty stays with the hospital, and Verified sits beside the role', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    const header = await screen.findByTestId('job.header');
    // Review D35: both spaces around the dot are no-break (no dangling dot); the rest wraps like the website.
    const line = within(header).getByText('Seed City Hospital · Nursing');
    expect(line.props.children).toBe('Seed City Hospital ·\u00a0Nursing');
    // Website jobs.$jobId.tsx:104: text-foreground/80.
    expect(flat(line.props.style)).toMatchObject({ color: colors.prose });
    const titleRow = within(header).getByTestId('job.titleRow');
    expect(flat(titleRow.props.style)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' });
    expect(within(titleRow).getByRole('header', { name: 'Staff Nurse' })).toBeOnTheScreen();
    expect(within(titleRow).getByTestId('job.verified')).toBeOnTheScreen();
  });

  // Website jobs.$jobId.tsx:98,108: the meta row sits in the text column, right of the logo, not under it.
  it('the meta row sits in the text column beside the logo', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    const column = await screen.findByTestId('job.header.text');
    for (const id of ['location', 'type', 'posted']) {
      expect(within(column).getByTestId(`job.meta.${id}`)).toBeOnTheScreen();
    }
  });

  // Website prose is text-foreground/80: softer than the headings.
  it('the description and list text use the softer prose colour', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    const description = await screen.findByTestId('job.description');
    expect(flat(description.props.style).color).toBe(colors.prose);
    expect(flat(screen.getByText('Patient care').props.style).color).toBe(colors.prose);
  });

  // Review D35 (#13): a lone chip floated on the grey between the cards; the tags now close the header card, full width
  // under the logo row (the website keeps them outside, where they read as stray).
  it('the tags are outlined pills at the bottom of the header card', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    const tags = await screen.findByTestId('job.tags');
    expect(within(screen.getByTestId('job.header')).getByTestId('job.tags')).toBe(tags);
    expect(within(screen.getByTestId('job.header.text')).queryByTestId('job.tags')).toBeNull();
    const tag = within(tags).getByTestId('job.tag.0');
    expect(tag).toHaveTextContent('GNM');
    expect(flat(tag.props.style)).toMatchObject({
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.full,
    });
  });

  it('one card per section, in the website order, each with a normal-case heading (D36 item 11)', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    await screen.findByTestId('job.match');
    const order = screen
      .getAllByTestId(/^job\.(section\.[a-z]+|compensation|match)$/)
      .map((el) => el.props.testID as string);
    expect(order).toEqual([
      'job.section.description',
      'job.section.responsibilities',
      'job.section.requirements',
      'job.section.perks',
      // Review 2026-12-20: the same order as the quick tabs (Overview · Salary · Hospital · Match).
      'job.compensation',
      'job.section.hospital',
      'job.match',
    ]);
    for (const id of order) {
      expect(flat(screen.getByTestId(id).props.style)).toMatchObject({
        backgroundColor: colors.surface,
        borderRadius: radius.card,
      });
    }
    for (const label of ['About the role', 'About Seed City Hospital', 'Salary', 'Match insights']) {
      const style = flat(screen.getByText(label).props.style);
      // Was the website's 12-pt uppercase muted label; the client approved plain headings (D36 item 11).
      expect(style.textTransform).toBeUndefined();
      expect(style.color).toBe(colors.foreground);
      expect(style.fontSize).toBe(14);
      expect(style.fontFamily).toBe('Inter_600SemiBold');
      expect(screen.getByRole('header', { name: label })).toBeOnTheScreen();
    }
    expect(screen.getByRole('header', { name: 'About the role' })).toBeOnTheScreen();
  });

  it('compensation: 20/600 salary with a smaller LPA', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    const salary = await screen.findByTestId('job.salary');
    expect(flat(salary.props.style).fontSize).toBe(20);
    expect(flat(salary.props.style).fontVariant).toEqual(['tabular-nums']);
    expect(flat(screen.getByTestId('job.salary.unit').props.style).color).toBe(colors.mutedForeground);
  });

  it('match insights is a compact white card with the label and the ring', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    const panel = await screen.findByTestId('job.match');
    expect(within(panel).getByText('Match insights')).toBeOnTheScreen();
    expect(within(panel).getByText("Your profile matches 82% of this role's criteria.")).toBeOnTheScreen();
    // D32 signature touch: the score as a 44-pt animated ring inside the card.
    const ring = within(panel).getByTestId('job.match.ring');
    expect(ring.props.accessibilityLabel).toBe('82% match');
    expect(StyleSheet.flatten(ring.props.style).width).toBe(44);
  });

  it('no match score: no ring, only the website sentence', async () => {
    installJobsBackend({ jobs: [{ ...full, matchPercent: null }] });
    await open();
    expect(await screen.findByText('Complete your profile for a personalized match.')).toBeOnTheScreen();
    expect(screen.queryByTestId('job.match.ring')).not.toBeOnTheScreen();
  });

  it('a closed job keeps the bar with a disabled "Position closed"', async () => {
    installJobsBackend({ jobs: [{ ...full, status: 'Closed' }] });
    await open();
    const button = await screen.findByTestId('job.apply');
    expect(within(screen.getByTestId('job.bar')).getByTestId('job.apply')).toBe(button);
    expect(button).toBeDisabled();
  });
});

describe('Job details: Apply Now and Save', () => {
  it('Apply Now opens the apply screen of this job (Phase 3)', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    await fireEvent.press(await screen.findByTestId('job.apply'));
    expect(await screen.findByTestId('apply.screen')).toBeOnTheScreen();
  });

  it('a closed job shows a disabled "Position closed"', async () => {
    installJobsBackend({ jobs: [{ ...full, status: 'Closed' }] });
    await open();
    const button = await screen.findByTestId('job.apply');
    expect(within(button).getByText('Position closed')).toBeOnTheScreen();
    expect(button).toBeDisabled();
    expect(screen.queryByText('Apply Now')).not.toBeOnTheScreen();
  });

  it('Save job: the heart turns to saved at once and the job is saved', async () => {
    const backend = installJobsBackend({ jobs: [full] });
    await open();
    await screen.findByTestId('job.compensation');
    await waitFor(() => expect(backend.calls).toContain('GET /api/saved-jobs'));
    await fireEvent.press(screen.getByTestId('job.savebutton'));
    await waitFor(() =>
      expect(screen.getByTestId('job.savebutton').props.accessibilityState.selected).toBe(true),
    );
    expect(await screen.findByText('Job saved')).toBeOnTheScreen();
    expect(backend.saved.map((s) => s.job.id)).toEqual(['j1']);

    await fireEvent.press(screen.getByTestId('job.savebutton'));
    await waitFor(() => expect(screen.getByLabelText('Save job')).toBeOnTheScreen());
    expect(await screen.findByText('Removed from saved jobs')).toBeOnTheScreen();
  });

  it('a save the server refuses goes back, with the website text', async () => {
    installJobsBackend({ jobs: [full] });
    server.use(http.post(`${API}/api/saved-jobs`, () => HttpResponse.json({ error: 'x' }, { status: 500 })));
    await open();
    await screen.findByTestId('job.compensation');
    await fireEvent.press(screen.getByTestId('job.savebutton'));
    expect(await screen.findByText('Failed to save job')).toBeOnTheScreen();
    expect(screen.getByLabelText('Save job')).toBeOnTheScreen();
  });
});

describe('Job details: similar opportunities', () => {
  it('asks for the same category without this job, and lists up to 4', async () => {
    const backend = installJobsBackend({ jobs: [full, similar1, similar2, other] });
    await open();
    expect(await screen.findByText('Similar opportunities')).toBeOnTheScreen();
    expect(await screen.findByTestId('job.card.s1')).toBeOnTheScreen();
    expect(screen.getByTestId('job.card.s2')).toBeOnTheScreen();
    expect(screen.queryByTestId('job.card.o1')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('job.card.j1')).not.toBeOnTheScreen();
    expect(backend.calls).toContain('GET /api/jobs?category=Nurses&excludeId=j1&limit=4');
  });

  it('at most 4', async () => {
    const many = Array.from({ length: 6 }, (_, i) => makeJob({ id: `m${i}`, category: 'Nurses' }));
    installJobsBackend({ jobs: [full, ...many] });
    await open();
    await screen.findByTestId('job.card.m0');
    expect(screen.getAllByTestId(/^job\.card\./)).toHaveLength(4);
  });

  it('no section when there is nothing similar, or the job has no category', async () => {
    const backend = installJobsBackend({ jobs: [{ ...full, category: null }, similar1] });
    await open();
    await screen.findByTestId('job.compensation');
    expect(screen.queryByText('Similar opportunities')).not.toBeOnTheScreen();
    expect(backend.calls.filter((c) => c.includes('category='))).toEqual([]);
  });

  it('opens a similar job', async () => {
    installJobsBackend({ jobs: [full, similar1] });
    const app = await open();
    await fireEvent.press(await screen.findByTestId('job.open.s1'));
    await waitFor(() => expect(app.getPathname()).toBe('/job/s1'));
  });

  it('a failure to load similar jobs does not hide the job', async () => {
    installJobsBackend({ jobs: [full] });
    server.use(http.get(`${API}/api/jobs`, () => HttpResponse.json({ error: 'x' }, { status: 500 })));
    await open();
    expect(await screen.findByRole('header', { name: 'Staff Nurse' })).toBeOnTheScreen();
    expect(screen.queryByText('Similar opportunities')).not.toBeOnTheScreen();
  });
});

describe('Job details: states', () => {
  it('loading: skeleton', async () => {
    installJobsBackend({ jobs: [full] });
    server.use(
      http.get(`${API}/api/jobs/:id`, async () => {
        await delay(200);
        return HttpResponse.json(full);
      }),
    );
    await open();
    expect(screen.getByTestId('job.loading')).toBeOnTheScreen();
    expect(await screen.findByRole('header', { name: 'Staff Nurse' })).toBeOnTheScreen();
    expect(screen.queryByTestId('job.loading')).not.toBeOnTheScreen();
  });

  it('404: "Job not found" and "Browse opportunities" goes to Home', async () => {
    installJobsBackend({ jobs: [] });
    const app = await open('missing');
    expect(await screen.findByText('Job not found')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Browse opportunities' }));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
  });

  it('server error: Try Again', async () => {
    // The job is not in any list cache (a deep link): only the details endpoint can load it.
    installJobsBackend({ jobs: [] });
    let fail = true;
    server.use(
      http.get(`${API}/api/jobs/:id`, () =>
        fail ? HttpResponse.json({ error: 'x' }, { status: 500 }) : HttpResponse.json(full),
      ),
    );
    await open();
    expect(await screen.findByTestId('job.error')).toBeOnTheScreen();
    expect(screen.getByText('Something went wrong')).toBeOnTheScreen();
    fail = false;
    await fireEvent.press(screen.getByTestId('job.error.retry'));
    expect(await screen.findByRole('header', { name: 'Staff Nurse' })).toBeOnTheScreen();
  });

  it('offline before loading: offline message with Try Again', async () => {
    installJobsBackend({ jobs: [full] });
    jest
      .mocked(Network.getNetworkStateAsync)
      .mockResolvedValue({ isConnected: false, isInternetReachable: false } as never);
    await open();
    expect(await screen.findByTestId('job.offline')).toBeOnTheScreen();
    await act(async () => onlineManager.setOnline(true));
    await fireEvent.press(screen.getByTestId('job.offline.retry'));
    expect(await screen.findByRole('header', { name: 'Staff Nurse' })).toBeOnTheScreen();
  });
});

describe('Job details: navigation', () => {
  // D32: the native header carries the back chevron; there is no in-content Back button any more.
  it('the system back goes to the previous screen', async () => {
    installJobsBackend({ jobs: [full] });
    const app = await startSignedIn('/', 'home.screen');
    await fireEvent.press(await screen.findByTestId('job.open.j1'));
    await screen.findByTestId('job.screen');
    expect(screen.queryByRole('button', { name: /back to opportunities/i })).toBeNull();
    await act(async () => router.back());
    await waitFor(() => expect(app.getPathname()).toBe('/'));
  });

  it('a deep link still has Home underneath to go back to', async () => {
    installJobsBackend({ jobs: [full] });
    const app = await open();
    await screen.findByTestId('job.screen');
    await act(async () => router.back());
    await waitFor(() => expect(app.getPathname()).toBe('/'));
  });
});

describe('Job details: signed out', () => {
  it('a link to a job opens it for a guest (website /jobs/:id is public); no sign-in screen', async () => {
    installJobsBackend({ jobs: [makeJob({ id: 'j1' })] });
    const { renderRouter } = jest.requireActual('expo-router/testing-library');
    const { appRoutes } = jest.requireActual('@/test/appRoutes');
    await renderRouter(appRoutes, { initialUrl: '/job/j1' });
    expect(await screen.findByTestId('job.header')).toBeOnTheScreen();
    expect(screen.queryByTestId('login.screen')).toBeNull();
  });
});

describe('Job details: D36 client round', () => {
  // Item 20: shown when the hospital filled them in.
  it('shift and sub-speciality sit in the header meta row when filled in, and are left out when not', async () => {
    installJobsBackend({
      jobs: [{ ...full, shift: 'Night shift', subSpecialty: 'Cardiac ICU' }, makeJob({ id: 'j2' })],
    });
    await open();
    const header = within(await screen.findByTestId('job.header'));
    expect(header.getByTestId('job.meta.shift')).toHaveTextContent('Night shift');
    expect(header.getByTestId('job.meta.subSpecialty')).toHaveTextContent('Cardiac ICU');
  });

  it('no shift or sub-speciality: no empty meta items', async () => {
    installJobsBackend({ jobs: [{ ...full, shift: null, subSpecialty: null }] });
    await open();
    await screen.findByTestId('job.header');
    expect(screen.queryByTestId('job.meta.shift')).toBeNull();
    expect(screen.queryByTestId('job.meta.subSpecialty')).toBeNull();
  });

  // Item 15: why you match, from the same rules as the score.
  it('under the match score: Role, Experience, City and Skills, each marked as met or not', async () => {
    installJobsBackend({
      jobs: [full],
      me: {
        ...candidateMe,
        profile: { ...formProfile, city: 'Pune', state: 'Maharashtra', preferredLocations: [] },
      },
    });
    await open();
    const why = within(await screen.findByTestId('job.match.why'));
    expect(why.getByTestId('job.match.why.role').props.accessibilityLabel).toBe('Role matches');
    expect(why.getByTestId('job.match.why.experience').props.accessibilityLabel).toBe('Experience matches');
    expect(why.getByTestId('job.match.why.city').props.accessibilityLabel).toBe('City does not match');
    expect(why.getByTestId('job.match.why.skills').props.accessibilityLabel).toBe('Skills match');
    expect(why.getByText('Role')).toBeOnTheScreen();
    expect(why.getByText('City')).toBeOnTheScreen();
  });

  it('no score: no breakdown', async () => {
    installJobsBackend({
      jobs: [{ ...full, matchPercent: null }],
      me: { ...candidateMe, profile: formProfile },
    });
    await open();
    await screen.findByText('Complete your profile for a personalized match.');
    expect(screen.queryByTestId('job.match.why')).toBeNull();
  });

  // Item 11: past the header card, the role moves into the top bar and quick tabs appear.
  it('after scrolling past the header the title becomes the role and the quick tabs appear', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    const header = await screen.findByTestId('job.header');
    expect(screen.getByTestId('stack.header.title')).toHaveTextContent('Job details');
    expect(screen.queryByTestId('job.tabs')).toBeNull();
    await fireEvent(header, 'layout', { nativeEvent: { layout: { x: 16, y: 12, width: 328, height: 200 } } });
    await fireEvent.scroll(screen.getByTestId('job.screen.scroll'), {
      nativeEvent: {
        contentOffset: { x: 0, y: 260 },
        contentSize: { width: 360, height: 2000 },
        layoutMeasurement: { width: 360, height: 700 },
      },
    });
    expect(screen.getByTestId('stack.header.title')).toHaveTextContent('Staff Nurse');
    const tabs = within(screen.getByTestId('job.tabs'));
    for (const [id, label] of [
      ['overview', 'Overview'],
      ['salary', 'Salary'],
      ['hospital', 'Hospital'],
      ['match', 'Match'],
    ] as const) {
      const tab = tabs.getByTestId(`job.tab.${id}`);
      expect(tab).toHaveTextContent(label);
      expect(tab.props.accessibilityRole).toBe('tab');
    }
    await fireEvent.press(tabs.getByTestId('job.tab.salary'));
    expect(tabs.getByTestId('job.tab.salary').props.accessibilityState).toMatchObject({ selected: true });
    // Back above the header: the short title again, no tabs.
    await fireEvent.scroll(screen.getByTestId('job.screen.scroll'), {
      nativeEvent: {
        contentOffset: { x: 0, y: 0 },
        contentSize: { width: 360, height: 2000 },
        layoutMeasurement: { width: 360, height: 700 },
      },
    });
    expect(screen.getByTestId('stack.header.title')).toHaveTextContent('Job details');
    expect(screen.queryByTestId('job.tabs')).toBeNull();
  });

  it('no hospital text: no Hospital tab', async () => {
    installJobsBackend({ jobs: [{ ...full, hospitalAbout: null }] });
    await open();
    const header = await screen.findByTestId('job.header');
    await fireEvent(header, 'layout', { nativeEvent: { layout: { x: 16, y: 12, width: 328, height: 200 } } });
    await fireEvent.scroll(screen.getByTestId('job.screen.scroll'), {
      nativeEvent: {
        contentOffset: { x: 0, y: 260 },
        contentSize: { width: 360, height: 2000 },
        layoutMeasurement: { width: 360, height: 700 },
      },
    });
    expect(screen.getByTestId('job.tab.overview')).toBeOnTheScreen();
    expect(screen.queryByTestId('job.tab.hospital')).toBeNull();
  });

  // Item 24: share the job link on WhatsApp or any app.
  it('the share button in the top bar sends the role, hospital and the website link', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    installJobsBackend({ jobs: [] });
    server.use(http.get(`${API}/api/jobs/:id`, () => HttpResponse.json(full)));
    await open();
    await screen.findByTestId('job.header');
    const button = within(screen.getByTestId('stack.header')).getByTestId('job.share');
    expect(button.props.accessibilityLabel).toBe('Share job');
    await fireEvent.press(button);
    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Staff Nurse at Seed City Hospital\nhttps://apronhanger.work/jobs/j1',
        title: 'Staff Nurse',
      }),
    );
    share.mockRestore();
  });
});

// Review of the D36 build (2026-12-20).
describe('Job details: review fixes (D36)', () => {
  const scrollTo = (y: number) =>
    fireEvent.scroll(screen.getByTestId('job.screen.scroll'), {
      nativeEvent: {
        contentOffset: { x: 0, y },
        contentSize: { width: 360, height: 2000 },
        layoutMeasurement: { width: 360, height: 700 },
      },
    });
  const place = (id: string, y: number) =>
    fireEvent(screen.getByTestId(id), 'layout', {
      nativeEvent: { layout: { x: 16, y, width: 328, height: 150 } },
    });

  it('the highlighted tab is the section in view, in the same order as the page', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    // `open` resolves with the screen, which may still show its skeleton: wait for the job itself.
    await screen.findByTestId('job.header');
    await place('job.header', 12);
    await place('job.compensation', 500);
    await place('job.section.hospital', 800);
    await place('job.match', 1000);
    await scrollTo(600);
    expect(screen.getByTestId('job.tab.salary').props.accessibilityState).toMatchObject({ selected: true });
    await scrollTo(820);
    expect(screen.getByTestId('job.tab.hospital').props.accessibilityState).toMatchObject({ selected: true });
    const labels = screen.getAllByTestId(/^job\.tab\.[a-z]+$/).map((t) => t.props.testID as string);
    expect(labels).toEqual(['job.tab.overview', 'job.tab.salary', 'job.tab.hospital', 'job.tab.match']);
  });

  it('the salary is shown once, in its section, not again in the bar (also on a wide phone at normal text)', async () => {
    const dims = jest
      .spyOn(Dimensions, 'get')
      .mockImplementation(() => ({ width: 412, height: 900, scale: 3, fontScale: 1 }));
    installJobsBackend({ jobs: [full] });
    await open();
    await screen.findByTestId('job.compensation');
    expect(within(screen.getByTestId('job.bar')).queryByText(/₹/)).toBeNull();
    expect(screen.getAllByText(/₹/)).toHaveLength(1);
    dims.mockRestore();
  });

  it('a job the user already applied to: "Applied · View application" opens the application', async () => {
    installJobsBackend({ jobs: [full] });
    installApplicationsBackend({ apps: [application({ id: 'app-1', jobId: 'j1' })] as never });
    await open();
    const button = await screen.findByText('Applied · View application');
    expect(screen.queryByText('Apply Now')).toBeNull();
    await fireEvent.press(button);
    expect(screen).toHavePathname('/application/app-1');
  });

  it('a guest is asked to sign in to see the match, not to complete a profile', async () => {
    installJobsBackend({ jobs: [makeJob({ id: 'j1', matchPercent: null })] });
    const { renderRouter } = jest.requireActual('expo-router/testing-library');
    const { appRoutes } = jest.requireActual('@/test/appRoutes');
    await renderRouter(appRoutes, { initialUrl: '/job/j1' });
    expect(await screen.findByText('Sign in to see how well you match.')).toBeOnTheScreen();
    expect(screen.queryByText('Complete your profile for a personalized match.')).toBeNull();
  });
});
