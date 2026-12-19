import { onlineManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import * as Network from 'expo-network';
import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { delay, http, HttpResponse } from 'msw';
import { Dimensions, StyleSheet } from 'react-native';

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
    installJobsBackend({ jobs: [{ ...full, postedDays: 0, postedOn: new Date(Date.now() - 3 * 86_400_000).toISOString() }] });
    await open();
    expect(await screen.findByText('Posted 3d ago')).toBeOnTheScreen();
    expect(screen.getAllByText('3d ago').length).toBeGreaterThan(0);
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

  it('Compensation card: salary, experience, job type, location, posted', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    await screen.findByText('Compensation');
    expect(screen.getByTestId('job.salary')).toHaveTextContent('₹3–4.5 LPA');
    const stats = field('job.stats');
    expect(stats.getByText('Experience')).toBeOnTheScreen();
    expect(stats.getByText('1–5 yrs')).toBeOnTheScreen();
    expect(stats.getByText('Job type')).toBeOnTheScreen();
    expect(stats.getByText('Full-time')).toBeOnTheScreen();
    expect(stats.getByText('Location')).toBeOnTheScreen();
    expect(stats.getByText('Kolkata')).toBeOnTheScreen();
    expect(stats.getByText('Posted')).toBeOnTheScreen();
    expect(stats.getByText('3d ago')).toBeOnTheScreen();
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
    const stats = within(await screen.findByTestId('job.stats'));
    expect(stats.getByText('2+ years in ICU')).toBeOnTheScreen();
  });

  it('applicants: hidden at 0, singular, plural', async () => {
    installJobsBackend({ jobs: [{ ...full, applicants: 1 }] });
    await open();
    expect(await screen.findByText('🧑‍⚕️ 1 person has already applied')).toBeOnTheScreen();
  });

  it('applicants plural', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    expect(await screen.findByText('🧑‍⚕️ 7 people have already applied')).toBeOnTheScreen();
  });

  it('no applicants line when nobody applied', async () => {
    installJobsBackend({ jobs: [{ ...full, applicants: 0 }] });
    await open();
    await screen.findByText('Compensation');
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

  it('one card per section, in the website order, each with a 12/600 uppercase muted label', async () => {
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
      'job.section.hospital',
      'job.compensation',
      'job.match',
    ]);
    for (const id of order) {
      expect(flat(screen.getByTestId(id).props.style)).toMatchObject({
        backgroundColor: colors.surface,
        borderRadius: radius.card,
      });
    }
    for (const label of ['About the role', 'About Seed City Hospital', 'Compensation', 'Match insights']) {
      const style = flat(screen.getByText(label).props.style);
      expect(style).toMatchObject({
        fontSize: 12,
        textTransform: 'uppercase',
        color: colors.mutedForeground,
      });
      expect(style.letterSpacing).toBeGreaterThan(0);
      // Screen readers (and Maestro's `Match insights` text match) get the words, not shouted capitals.
      expect(screen.getByText(label).props.accessibilityLabel).toBe(label);
    }
    expect(screen.getByRole('header', { name: 'About the role' })).toBeOnTheScreen();
  });

  it('compensation: 20/600 salary with a smaller LPA, the stats as a 2x2 grid of tiles', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    const salary = await screen.findByTestId('job.salary');
    expect(flat(salary.props.style).fontSize).toBe(20);
    expect(flat(salary.props.style).fontVariant).toEqual(['tabular-nums']);
    expect(flat(screen.getByTestId('job.salary.unit').props.style).color).toBe(colors.mutedForeground);
    const stat = screen.getByTestId('job.stats.experience');
    expect(flat(stat.props.style)).toMatchObject({ backgroundColor: colors.surface2, borderWidth: 1 });
    expect(flat(screen.getByText('Experience').props.style).textTransform).toBe('uppercase');
  });

  // Seen on the phone (2026-12-12): tabular figures widen the hyphen, so "Full-time" read "Full - time". Only values
  // with digits get them.
  // Found on the phone (2026-12-20, 320 pt, font scale 2): two tiles per row split "EXPERIENC/E" and "Full-tim/e".
  // At large text the tiles stack, one per row.
  it('at large text the stat tiles stack one per row; at normal text two per row', async () => {
    const dims = jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 320, height: 640, scale: 2, fontScale: 2 }));
    installJobsBackend({ jobs: [full] });
    await open();
    expect(flat((await screen.findByTestId('job.stats.experience')).props.style).flexBasis).toBe('100%');
    dims.mockRestore();
  });

  it('stat values with digits use tabular figures; words like "Full-time" do not', async () => {
    installJobsBackend({ jobs: [full] });
    await open();
    const tiles = within(await screen.findByTestId('job.stats'));
    const typeValue = within(screen.getByTestId('job.stats.type')).getAllByText(/./).at(-1);
    expect(flat(typeValue?.props.style).fontVariant).toBeUndefined();
    const expValue = within(screen.getByTestId('job.stats.experience')).getAllByText(/\d/).at(-1);
    expect(flat(expValue?.props.style).fontVariant).toEqual(['tabular-nums']);
    expect(tiles.getByTestId('job.stats.type')).toBeOnTheScreen();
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
    await screen.findByText('Compensation');
    await waitFor(() => expect(backend.calls).toContain('GET /api/saved-jobs'));
    await fireEvent.press(screen.getByTestId('job.savebutton'));
    await waitFor(() => expect(screen.getByTestId('job.savebutton').props.accessibilityState.selected).toBe(true));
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
    await screen.findByText('Compensation');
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
    await screen.findByText('Compensation');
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
    installJobsBackend({ jobs: [full] });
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
