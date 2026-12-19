import { onlineManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import * as Network from 'expo-network';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { delay, http, HttpResponse } from 'msw';
import { Dimensions, StyleSheet } from 'react-native';

import { appRoutes } from '@/test/appRoutes';
import { candidateMe, formProfile } from '@/test/fixtures/jobs';
import { API } from '@/test/msw/handlers';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, hero, radius, shadows } from '@/theme/tokens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

const nurse = makeJob({
  postedOn: null, // posted today by postedDays 0 (see the note on doctor below)
  id: 'n1',
  role: 'Staff Nurse',
  hospital: 'Seed City Hospital',
  category: 'Nurses',
  city: 'Kolkata',
  matchPercent: 82,
});
const doctor = makeJob({
  id: 'd1',
  role: 'Cardiologist',
  hospital: 'Valley Care',
  category: 'Doctors',
  city: 'Bengaluru',
  matchPercent: 64,
  postedDays: 3,
  // No postedOn: these jobs set their age with postedDays (the fallback). The shared fixture's postedOn would date
  // them all 25 Oct 2026, and the app now works the age out from postedOn (bug fix 2026-12-19).
  postedOn: null,
});
const dentist = makeJob({
  id: 't1',
  role: 'Dental Surgeon',
  hospital: 'Smile Clinic',
  category: 'Dentists',
  city: 'Pune',
  matchPercent: 55,
  postedDays: 5,
  postedOn: null,
});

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

const home = () => startSignedIn('/', 'home.screen');
const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

// R2: the brand moment (a navy band behind the headline, the white search overlapping its bottom edge) and the
// elevated tiles (white + soft shadow instead of an invisible tonal fill). Wording and testIDs stay.
/** useWindowDimensions reads Dimensions.get('window'); React Native's Jest setup reports font scale 2. */
let dimensions: jest.SpyInstance | undefined;
function atFontScale(fontScale: number) {
  dimensions = jest
    .spyOn(Dimensions, 'get')
    .mockImplementation(() => ({ width: 390, height: 844, scale: 3, fontScale }));
}
afterEach(() => {
  dimensions?.mockRestore();
  dimensions = undefined;
});

// Client 2026-12-19: the photo slider becomes a living navy aurora (HeroAurora.test covers the motion), with the glass
// "Verified hospitals · Live openings" pill, a light headline with "curated" in a sky accent, a light subtitle, a
// ticker of real openings (JobTicker.test) and the website's white search card (role, city, "Search roles").
describe('Home: aurora hero and tiles', () => {
  it('the aurora hero: live pill, light headline with "curated" in the sky accent, light subtitle', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    expect(screen.getByTestId('home.hero.aurora', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByTestId('home.hero.slide.0', { includeHiddenElements: true })).toBeNull(); // photos gone
    expect(screen.queryByTestId('home.hero.dots')).toBeNull();
    expect(screen.getByTestId('home.hero.badge')).toHaveTextContent('Verified hospitals · Live openings');
    const headline = screen.getByRole('header', { name: 'Your next clinical role, curated for you.' });
    expect(flat(headline.props.style)).toMatchObject({ color: hero.ink, fontSize: 26 });
    expect(flat(screen.getByText('curated').props.style).color).toBe(hero.accent);
    const subtitle = screen.getByText(
      // Review 2026-12-19: a no-break space keeps the dash with "India" (it dangled alone at a line end).
      'Browse verified healthcare openings across India\u00A0— salary disclosed, credentials checked.',
    );
    expect(flat(subtitle.props.style).color).toBe(hero.inkSoft);
    // No fixed heights on the hero: it grows with the text (font scale 2).
    expect(flat(screen.getByTestId('home.hero').props.style).height).toBeUndefined();
  });

  it('the hero ticker shows real openings and a tap opens the job', async () => {
    installJobsBackend({ jobs: [nurse, doctor] });
    await home();
    const chip = await screen.findByTestId('home.hero.ticker.d1');
    expect(chip).toHaveTextContent(/^Cardiologist\s*· Valley Care$/);
    await fireEvent.press(chip);
    expect(await screen.findByTestId('job.screen')).toBeOnTheScreen();
  });

  // Raj 2026-12-19: app-friendly, less height. The three-row website card (≈174 pt) became one pill, like the
  // big consumer apps: magnifier, one prompt, a round brand arrow. Still one button that opens Search.
  it('the search is one 52-pt pill with a prompt and a round brand arrow, with depth', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    const search = screen.getByRole('search', { name: 'Search jobs by role, specialty or city' });
    expect(search.props.testID).toBe('home.search');
    expect(within(search).getByText('Search role, specialty or city')).toBeOnTheScreen();
    expect(within(search).queryByText('Search roles')).toBeNull();
    expect(flat(search.props.style)).toMatchObject({
      minHeight: 52,
      borderRadius: radius.full,
      boxShadow: shadows.pop,
    });
    const cta = flat(screen.getByTestId('home.search.cta').props.style);
    expect(cta).toMatchObject({
      width: 36,
      height: 36,
      borderRadius: radius.full,
      backgroundColor: colors.brand,
    });
  });

  it('the footer closes the page (client #5)', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    expect(screen.getByTestId('home.footer')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('home.footer')).getByText(/Made for India's healthcare workforce\./),
    ).toBeOnTheScreen();
  });

  it('the three tiles are white cards with depth (D33: radius 16, card shadow), the same min height, icons on top', async () => {
    atFontScale(1);
    installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    const tiles = ['home.link.saved', 'home.link.gov', 'home.link.intl'].map((id) =>
      flat(screen.getByTestId(id).props.style),
    );
    for (const t of tiles) {
      expect(t).toMatchObject({
        backgroundColor: colors.surface,
        borderRadius: radius.card,
        borderColor: colors.cardEdge,
        boxShadow: shadows.card,
        justifyContent: 'flex-start',
      });
      // Two label lines (D33) + the 28-pt icon circle + padding.
      expect(t.minHeight).toBeGreaterThanOrEqual(8 + 28 + 4 + 2 * 16 + 8);
    }
    // Review 2026-12-19: each icon sits in a tinted brand circle.
    for (const id of ['home.link.saved', 'home.link.gov', 'home.link.intl']) {
      expect(flat(screen.getByTestId(`${id}.icon`).props.style)).toMatchObject({
        width: 28,
        height: 28,
        borderRadius: radius.full,
        backgroundColor: colors.brandSoft,
      });
    }
    expect(new Set(tiles.map((t) => t.minHeight)).size).toBe(1);
    // The labels are capped together (found on the phone: one shrank while the others grew).
    expect(screen.getByText('International jobs')).toHaveProp('maxFontSizeMultiplier', 1.3);
    expect(screen.getByText('International jobs')).toHaveProp('minimumFontScale', 0.85);
  });

  it('R3 a11y P2-7: above font scale 1.3 the three destinations are list rows (same testIDs), not tiles', async () => {
    atFontScale(2);
    installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    expect(screen.getByTestId('home.links')).toBeOnTheScreen();
    expect(screen.getByTestId('home.link.intl.title')).toHaveTextContent('International jobs');
    expect(screen.getByTestId('home.link.intl.chevron')).toBeOnTheScreen();
  });

  // Client review 2026-12-12 (x02): at large text the rows sat inside the hero padding AND the card margin (32 pt in).
  it('above font scale 1.3 the destination rows are inset once, like the job cards', async () => {
    atFontScale(2);
    installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    expect(flat(screen.getByTestId('home.links.wrap').props.style).paddingHorizontal ?? 0).toBe(0);
  });

  // Client review 2026-12-12 (s02): the chips were chopped 16 pt before the screen edge.
  it('the category rail scrolls to the screen edge: the side margin is inside the scroller', async () => {
    installJobsBackend({ jobs: [nurse, doctor] });
    await home();
    const rail = await screen.findByTestId('categories.rail');
    expect(flat(rail.props.contentContainerStyle).paddingHorizontal).toBe(16);
    expect(flat(screen.getByTestId('home.chips').props.style).paddingHorizontal ?? 0).toBe(0);
  });

  it('the hero subtitle grows at most 1.3x (at 2.0 the hero ate the screen)', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    expect(await screen.findByTestId('home.hero.subtitle')).toHaveProp('maxFontSizeMultiplier', 1.3);
  });

  it('the count line may wrap (it was cut at large text)', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    expect((await screen.findByTestId('home.count')).props.numberOfLines).toBeUndefined();
  });
});

// Website routes/index.tsx: a banner when there is no profile (useProfile() null), dismissed for this visit only.
describe('Home: build-your-profile banner', () => {
  it('signed in without a profile: "Build your ApronHanger CV in one go" with "Fill the form", which opens the form', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    const banner = await screen.findByTestId('home.banner');
    expect(within(banner).getByText('Build your ApronHanger CV in one go')).toBeOnTheScreen();
    expect(
      within(banner).getByText(
        "Fill the detailed form once — we'll generate your CV and unlock Quick Apply on every job.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId('home.banner.signup')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Fill the form' }));
    expect(await screen.findByTestId('builder.screen')).toBeOnTheScreen();
  });

  it('signed in with a built profile: no banner', async () => {
    installJobsBackend({ jobs: [nurse], me: { ...candidateMe, cvSource: 'form', profile: formProfile } });
    await home();
    await screen.findByTestId('job.card.n1');
    await waitFor(() => expect(screen.queryByTestId('home.banner')).toBeNull());
  });

  it('the cross dismisses it', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('home.banner');
    await fireEvent.press(screen.getByRole('button', { name: 'Dismiss banner' }));
    expect(screen.queryByTestId('home.banner')).toBeNull();
  });

  it('guest: "Join 1.2L+ healthcare professionals on ApronHanger"; Create Account opens sign-up, Build CV sign-in', async () => {
    installJobsBackend({ jobs: [nurse] });
    await renderRouter(appRoutes, { initialUrl: '/' });
    const banner = await screen.findByTestId('home.banner');
    expect(within(banner).getByText('Join 1.2L+ healthcare professionals on ApronHanger')).toBeOnTheScreen();
    expect(
      within(banner).getByText(
        'Create your candidate profile to get verified, unlock one-click applications, and get discovered by top hospitals.',
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Build CV' }));
    expect(await screen.findByTestId('login.screen')).toBeOnTheScreen();
  });

  // Website routes/index.tsx: the build strip sits above the hero, not under it.
  it('the banner is the slim strip above the hero', async () => {
    installJobsBackend({ jobs: [nurse] });
    await renderRouter(appRoutes, { initialUrl: '/' });
    await screen.findByTestId('home.banner');
    // Tree order: the strip comes first.
    const order = screen.getAllByTestId(/^home\.(banner|hero)$/).map((n) => n.props.testID as string);
    expect(order).toEqual(['home.banner', 'home.hero']);
  });

  it('guest: Create Account opens sign-up', async () => {
    installJobsBackend({ jobs: [nurse] });
    await renderRouter(appRoutes, { initialUrl: '/' });
    await screen.findByTestId('home.banner');
    await fireEvent.press(screen.getByRole('button', { name: 'Create Account' }));
    expect(await screen.findByTestId('signup.screen')).toBeOnTheScreen();
  });
});

describe('Home: loaded', () => {
  it('shows the website wording and every job card', async () => {
    installJobsBackend({ jobs: [nurse, doctor, dentist] });
    await home();
    expect(await screen.findByTestId('job.card.n1')).toBeOnTheScreen();
    expect(screen.getByTestId('job.card.d1')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'All Opportunities' })).toBeOnTheScreen();
    expect(screen.getByTestId('home.count')).toHaveTextContent('Showing 3 of 3 verified roles');
  });

  // D33: the website job card again (client #3, #4): the same facts in the website layout; "View Details" is drawn
  // inside the card button, the match is a ring.
  it('a card has the website fields: role, hospital, verified, specialty, type, experience, salary, posted, match', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    const card = await screen.findByTestId('job.card.n1');
    const c = within(card);
    expect(c.getByText('Seed City Hospital')).toBeOnTheScreen();
    expect(c.getByTestId('job.verified.n1')).toBeOnTheScreen();
    expect(c.getByText('Staff Nurse')).toBeOnTheScreen();
    expect(c.getByText('Full-time')).toBeOnTheScreen();
    expect(c.getByText('1–5 yrs')).toBeOnTheScreen();
    expect(c.getByText('₹3–4.5 LPA')).toBeOnTheScreen();
    expect(c.getByText('Today')).toBeOnTheScreen();
    expect(c.getByTestId('job.match.n1').props.accessibilityLabel).toBe('82% match');
    expect(c.getByText('View Details')).toBeOnTheScreen();
    expect(c.getByRole('button', { name: /^Staff Nurse at Seed City Hospital/ })).toBeOnTheScreen();
  });

  it('latest jobs first (postedDays ascending), like the website', async () => {
    installJobsBackend({ jobs: [dentist, doctor, nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    const ids = screen.getAllByTestId(/^job\.card\./).map((n) => n.props.testID);
    expect(ids).toEqual(['job.card.n1', 'job.card.d1', 'job.card.t1']);
  });

  it('Recommended for you: the best matches first, with their match score', async () => {
    installJobsBackend({ jobs: [dentist, doctor, nurse] });
    await home();
    await screen.findByTestId('recommended.rail');
    expect(screen.getByText('Recommended for you')).toBeOnTheScreen();
    expect(screen.getByText('Matched to your profile')).toBeOnTheScreen();
    const picks = screen.getAllByTestId(/^recommended\.job\./).map((n) => n.props.testID);
    expect(picks).toEqual(['recommended.job.n1', 'recommended.job.d1', 'recommended.job.t1']);
  });

  it('no match scores and no profile: "Unlock personalised recommendations"', async () => {
    installJobsBackend({ jobs: [makeJob({ id: 'x', matchPercent: null })] });
    await home();
    expect(await screen.findByTestId('recommended.prompt')).toBeOnTheScreen();
    expect(screen.getByText('Unlock personalised recommendations')).toBeOnTheScreen();
    expect(
      screen.getByText("Complete your profile and we'll match you to the best roles instantly."),
    ).toBeOnTheScreen();
  });

  it('the prompt has "Build my CV", which opens the profile form', async () => {
    installJobsBackend({ jobs: [makeJob({ id: 'x', matchPercent: null })] });
    await home();
    await fireEvent.press(await screen.findByTestId('recommended.build'));
    expect(await screen.findByTestId('builder.screen')).toBeOnTheScreen();
  });

  it('a profile of 20%+ is scored on the device and only jobs in its location are recommended', async () => {
    installJobsBackend({
      jobs: [nurse, doctor],
      me: {
        id: 'c1',
        cvSource: 'form',
        profile: {
          role: 'Nursing Professionals & Paramedics',
          yearsExperience: 3,
          city: 'Kolkata',
          state: 'West Bengal',
          preferredLocations: [],
          clinicalSkills: [],
          technicalSkills: [],
          completeness: 80,
        },
      },
    });
    await home();
    await screen.findByTestId('recommended.rail');
    const picks = screen.getAllByTestId(/^recommended\.job\./).map((n) => n.props.testID);
    expect(picks).toEqual(['recommended.job.n1']);
  });

  it('categories come from the jobs; choosing one filters the list and the count', async () => {
    installJobsBackend({ jobs: [nurse, doctor, dentist] });
    await home();
    await screen.findByTestId('categories.rail');
    expect(screen.getByTestId('categories.chip.all')).toBeOnTheScreen();
    expect(screen.getByTestId('categories.chip.Doctors')).toBeOnTheScreen();
    expect(screen.getByTestId('categories.chip.Nurses')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('categories.chip.Doctors'));
    expect(screen.getByTestId('home.count')).toHaveTextContent('Showing 1 of 3 verified roles');
    expect(screen.queryByTestId('job.card.n1')).not.toBeOnTheScreen();
    expect(screen.getByTestId('job.card.d1')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('categories.chip.all'));
    expect(screen.getByTestId('home.count')).toHaveTextContent('Showing 3 of 3 verified roles');
  });
});

describe('Home: navigation', () => {
  it('the row opens the job', async () => {
    installJobsBackend({ jobs: [nurse] });
    const app = await home();
    await fireEvent.press(await screen.findByTestId('job.open.n1'));
    await waitFor(() => expect(app.getPathname()).toBe('/job/n1'));
  });

  it('the title block opens the job too', async () => {
    installJobsBackend({ jobs: [nurse] });
    const app = await home();
    await fireEvent.press(await screen.findByTestId('job.title.n1'));
    await waitFor(() => expect(app.getPathname()).toBe('/job/n1'));
  });

  it('a recommended job opens the job', async () => {
    installJobsBackend({ jobs: [nurse] });
    const app = await home();
    await fireEvent.press(await screen.findByTestId('recommended.job.n1'));
    await waitFor(() => expect(app.getPathname()).toBe('/job/n1'));
  });

  it('the search bar opens Search', async () => {
    installJobsBackend({ jobs: [nurse] });
    const app = await home();
    await fireEvent.press(await screen.findByTestId('home.search'));
    await waitFor(() => expect(app.getPathname()).toBe('/search'));
  });

  it.each([
    ['home.link.saved', 'Saved jobs', '/saved-jobs'],
    ['home.link.gov', 'Govt jobs', '/gov-jobs'],
    ['home.link.intl', 'International jobs', '/intl-jobs'],
  ])('%s opens %s', async (testID, name, path) => {
    installJobsBackend({ jobs: [nurse] });
    const app = await home();
    await screen.findByTestId('job.card.n1');
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(testID));
    await waitFor(() => expect(app.getPathname()).toBe(path));
  });
});

describe('Home: saving', () => {
  it('the bookmark changes at once and the job is saved on the server', async () => {
    const backend = installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    await waitFor(() => expect(backend.calls).toContain('GET /api/saved-jobs'));
    expect(screen.getByLabelText('Save job')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('job.save.n1'));
    expect(await screen.findByLabelText('Remove from saved jobs')).toBeOnTheScreen();
    expect(await screen.findByText('Job saved')).toBeOnTheScreen();
    expect(backend.saved.map((s) => s.job.id)).toEqual(['n1']);
  });

  it('a saved job shows its bookmark filled; tapping removes it', async () => {
    const backend = installJobsBackend({
      jobs: [nurse],
      saved: [{ savedAt: '2026-10-26T09:00:00.000Z', job: nurse }],
    });
    await home();
    expect(await screen.findByLabelText('Remove from saved jobs')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('job.save.n1'));
    expect(await screen.findByLabelText('Save job')).toBeOnTheScreen();
    expect(await screen.findByText('Removed from saved jobs')).toBeOnTheScreen();
    expect(backend.saved).toEqual([]);
  });

  it('a save the server refuses goes back and the error is shown', async () => {
    installJobsBackend({ jobs: [nurse] });
    server.use(
      http.post(`${API}/api/saved-jobs`, () => HttpResponse.json({ error: 'nope' }, { status: 500 })),
    );
    await home();
    await screen.findByTestId('job.card.n1');
    await fireEvent.press(screen.getByTestId('job.save.n1'));
    expect(await screen.findByText('Failed to save job')).toBeOnTheScreen();
    expect(screen.getByLabelText('Save job')).toBeOnTheScreen();
  });
});

describe('Home: states', () => {
  it('loading: skeleton cards, no "no jobs" text', async () => {
    installJobsBackend({ jobs: [nurse] });
    server.use(
      http.get(`${API}/api/jobs`, async () => {
        await delay(200);
        return HttpResponse.json([nurse]);
      }),
    );
    await home();
    expect(screen.getByTestId('home.loading')).toBeOnTheScreen();
    // Review 2026-12-19: the skeleton no longer touches the tiles (the same 16-pt gap as the loaded chips row).
    expect(flat(screen.getByTestId('home.loading.wrap').props.style).paddingTop).toBe(16);
    expect(screen.queryByText('No open positions yet')).not.toBeOnTheScreen();
    expect(await screen.findByTestId('job.card.n1')).toBeOnTheScreen();
    expect(screen.queryByTestId('home.loading')).not.toBeOnTheScreen();
  });

  it('empty: the website text', async () => {
    installJobsBackend({ jobs: [] });
    await home();
    expect(await screen.findByText('No open positions yet')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Hospitals post roles from the recruiter portal. Check back soon or widen your search.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('home.count')).toHaveTextContent('Showing 0 of 0 verified roles');
  });

  it('error: "Something went wrong" with Try Again, which loads the list', async () => {
    installJobsBackend({ jobs: [nurse] });
    let fail = true;
    server.use(
      http.get(`${API}/api/jobs`, () =>
        fail ? HttpResponse.json({ error: 'boom' }, { status: 500 }) : HttpResponse.json([nurse]),
      ),
    );
    await home();
    expect(await screen.findByTestId('home.error')).toBeOnTheScreen();
    expect(screen.getByText('Something went wrong')).toBeOnTheScreen();
    expect(screen.getByText('Server error. Please try again in a moment.')).toBeOnTheScreen();
    expect(screen.queryByText('No open positions yet')).not.toBeOnTheScreen();

    fail = false;
    await fireEvent.press(screen.getByTestId('home.error.retry'));
    expect(await screen.findByTestId('job.card.n1')).toBeOnTheScreen();
  });

  it('offline before anything loaded: offline message with Try Again, not a skeleton for ever', async () => {
    installJobsBackend({ jobs: [nurse] });
    // The root layout feeds onlineManager from expo-network, so the phone has to report offline.
    jest
      .mocked(Network.getNetworkStateAsync)
      .mockResolvedValue({ isConnected: false, isInternetReachable: false } as never);
    await home();
    expect(await screen.findByTestId('home.offline')).toBeOnTheScreen();
    expect(screen.getByText("You're offline")).toBeOnTheScreen();
    expect(screen.getByTestId('offline.banner')).toBeOnTheScreen();

    await act(async () => onlineManager.setOnline(true));
    await fireEvent.press(screen.getByTestId('home.offline.retry'));
    expect(await screen.findByTestId('job.card.n1')).toBeOnTheScreen();
  });

  it('offline after loading: the list stays, with the offline banner', async () => {
    installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    await act(async () => onlineManager.setOnline(false));
    expect(screen.getByTestId('job.card.n1')).toBeOnTheScreen();
    expect(screen.getByTestId('offline.banner')).toBeOnTheScreen();
  });

  it('pull to refresh loads the list again', async () => {
    const backend = installJobsBackend({ jobs: [nurse] });
    await home();
    await screen.findByTestId('job.card.n1');
    const before = backend.calls.filter((c) => c === 'GET /api/jobs').length;
    backend.jobs.push(doctor);

    await act(async () => {
      screen.getByTestId('home.list').props.refreshControl.props.onRefresh();
    });
    expect(await screen.findByTestId('job.card.d1')).toBeOnTheScreen();
    expect(backend.calls.filter((c) => c === 'GET /api/jobs').length).toBeGreaterThan(before);
  });
});
