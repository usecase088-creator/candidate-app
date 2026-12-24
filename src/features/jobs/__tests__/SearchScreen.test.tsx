import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { Dimensions, StyleSheet } from 'react-native';

import { ROTATE_MS, SWAP_MS } from '@/components/ui/RotatingPlaceholder';
import { leaveToSearch } from '@/features/applications/afterApply';
import { useFilterStore } from '@/features/jobs/filterStore';
import { useHistoryStore } from '@/features/jobs/historyStore';
import { useFirstRun } from '@/features/onboarding/firstRun';
import { API } from '@/test/msw/handlers';
import { installJobsBackend, makeJob } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, fontSizes, radius, shadows } from '@/theme/tokens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

const nurse = makeJob({
  id: 'n1',
  role: 'Staff Nurse',
  specialty: 'Nursing',
  category: 'Nurses',
  city: 'Kolkata',
  location: 'Kolkata, West Bengal',
  type: 'Full-time',
  salaryMax: 4.5,
  experienceMin: 1,
  experienceMax: 5,
  postedDays: 2,
  // No postedOn: these jobs set their age with postedDays (the fallback). The shared fixture's postedOn would date
  // them all 25 Oct 2026, and the app now works the age out from postedOn (bug fix 2026-12-19).
  postedOn: null,
  matchPercent: 60,
});
const doctor = makeJob({
  id: 'd1',
  role: 'Cardiologist',
  specialty: 'Cardiology',
  category: 'Doctors',
  city: 'Bengaluru',
  location: 'Bengaluru, Karnataka',
  type: 'Locum',
  salaryMax: 40,
  experienceMin: 8,
  experienceMax: 15,
  postedDays: 0,
  postedOn: null,
  matchPercent: 90,
});
const tech = makeJob({
  id: 't1',
  role: 'Lab Technician',
  specialty: 'Pathology',
  category: 'Technicians',
  city: 'Pune',
  location: 'Pune, Maharashtra',
  type: 'Part-time',
  salaryMax: 3,
  experienceMin: 0,
  experienceMax: 2,
  postedDays: 9,
  postedOn: null,
  matchPercent: 52,
});

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

const search = () => startSignedIn('/search', 'search.screen');
/** D36 item 4: Search opens ready to type; "See all jobs" shows the whole list (what these older tests start from). */
async function searchAll() {
  const app = await search();
  await fireEvent.press(await screen.findByTestId('search.browseAll'));
  return app;
}
const ids = () => screen.queryAllByTestId(/^job\.card\./).map((n) => n.props.testID.replace('job.card.', ''));

async function openFilters() {
  await fireEvent.press(screen.getByTestId('search.filters'));
  await screen.findByTestId('filters.sheet');
}

describe('Search: text and city (website: lower-case includes, live)', () => {
  it('shows every job, newest first', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    expect(ids()).toEqual(['d1', 'n1', 't1']);
  });

  it('the two fields use the website placeholders', async () => {
    installJobsBackend({ jobs: [nurse] });
    await searchAll();
    expect(screen.getByTestId('search.query').props.placeholder).toBe('Role or specialty');
    expect(screen.getByTestId('search.city').props.placeholder).toBe('City or state');
  });

  it('D33: the fields and the Filters button sit in one white website search card', async () => {
    installJobsBackend({ jobs: [nurse] });
    await searchAll();
    const card = screen.getByTestId('search.card');
    expect(StyleSheet.flatten(card.props.style)).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      boxShadow: shadows.card,
    });
    for (const id of ['search.query', 'search.city', 'search.filters'])
      expect(within(card).getByTestId(id)).toBeOnTheScreen();
  });

  // Client review 2026-12-12 (s20): grey filled pills and a small grey Filters pill; Home has the white card with lines.
  it('the fields are lines in the card (as on Home) and Filters is an outline button', async () => {
    installJobsBackend({ jobs: [nurse] });
    await searchAll();
    for (const id of ['search.query.field', 'search.city.field'])
      expect(StyleSheet.flatten(screen.getByTestId(id).props.style).backgroundColor).toBe('transparent');
    expect(StyleSheet.flatten(screen.getByTestId('search.filters').props.style)).toMatchObject({
      backgroundColor: colors.surface,
      borderColor: colors.border,
    });
  });

  it('typing filters the list as you type', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'CARDIO');
    expect(ids()).toEqual(['d1']);
  });

  it('the city field matches city and location', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.changeText(screen.getByTestId('search.city'), 'karnataka');
    expect(ids()).toEqual(['d1']);
  });

  it('no matches: the website text', async () => {
    installJobsBackend({ jobs: [nurse] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'zzz');
    expect(await screen.findByText('No matches')).toBeOnTheScreen();
    expect(screen.getByText('Try clearing filters or searching for a different role.')).toBeOnTheScreen();
  });

  it('what was typed is still there after visiting Home and coming back', async () => {
    installJobsBackend({ jobs: [nurse, doctor] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'cardio');
    await act(async () => router.navigate('/'));
    await screen.findByTestId('home.screen');
    await act(async () => router.navigate('/search'));
    await screen.findByTestId('search.screen');
    expect(screen.getByTestId('search.query').props.value).toBe('cardio');
    await waitFor(() => expect(ids()).toEqual(['d1']));
  });
});

describe('Search: filter sheet', () => {
  it('opens with the website wording and the cities of the loaded jobs', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    expect(within(screen.getByTestId('filters.header')).getByText('Filters')).toBeOnTheScreen();
    expect(screen.getByText('No filters applied')).toBeOnTheScreen();
    expect(screen.getByText('3 cities available')).toBeOnTheScreen();
    for (const c of ['Bengaluru', 'Kolkata', 'Pune']) {
      expect(screen.getByTestId(`filters.city.${c}`)).toBeOnTheScreen();
    }
    for (const t of ['Full-time', 'Locum', 'Part-time', 'Contract']) {
      expect(screen.getByTestId(`filters.type.${t}`)).toBeOnTheScreen();
    }
    expect(screen.getByText('Latest roles')).toBeOnTheScreen();
    expect(screen.getByText('Salary high to low')).toBeOnTheScreen();
    expect(screen.getByText('Profile relevance')).toBeOnTheScreen();
  });

  it('R3 #14: the options scroll inside the sheet and the Reset / Show footer sits outside the scroll view', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    const scroll = screen.getByTestId('filters.scroll');
    expect(StyleSheet.flatten(scroll.props.style)).toMatchObject({ flex: 1 });
    expect(within(scroll).queryByTestId('filters.done')).toBeNull();
    expect(within(screen.getByTestId('filters.sheet')).getByTestId('filters.done')).toBeOnTheScreen();
    // Close the sheet so the next test starts on Search.
    await fireEvent.press(screen.getByTestId('filters.done'));
  });

  it('a city filter applies at once; the Done button shows how many roles match', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    await fireEvent.press(screen.getByTestId('filters.city.Kolkata'));
    expect(screen.getByText('1 applied')).toBeOnTheScreen();
    expect(screen.getByText('Show 1 role')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('filters.done'));
    expect(ids()).toEqual(['n1']);
  });

  it('job type, experience and salary', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();

    await fireEvent.press(screen.getByTestId('filters.type.Locum'));
    await fireEvent.press(screen.getByTestId('filters.type.Part-time'));
    expect(screen.getByText('Show 2 roles')).toBeOnTheScreen();

    // experience: + moves 1 year at a time
    for (let i = 0; i < 6; i++) await fireEvent.press(screen.getByTestId('filters.exp.plus'));
    expect(screen.getByTestId('filters.exp.value')).toHaveTextContent('6 yrs');
    expect(screen.getByText('6+ years minimum')).toBeOnTheScreen();
    expect(screen.getByText('Show 1 role')).toBeOnTheScreen();

    // salary: + moves 2 LPA at a time, shown as the website does
    await fireEvent.press(screen.getByTestId('filters.salary.plus'));
    expect(screen.getByTestId('filters.salary.value')).toHaveTextContent('₹2+ LPA');
    expect(screen.getByText('₹2+ LPA minimum')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('filters.done'));
    expect(ids()).toEqual(['d1']);
  });

  it('D32 R2 (issue 17): the website captions sit under the section headers as small muted lines (D33: 12 pt)', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    const captions = {
      sort: 'Control ranking',
      location: '3 cities available',
      exp: '0+ years minimum',
      type: 'Role structure',
    } as const;
    for (const [key, text] of Object.entries(captions)) {
      const header = screen.getByTestId(`filters.group.${key}.header`);
      // Stacked (title, then caption), not a right-aligned value on the title row.
      expect(StyleSheet.flatten(header.props.style)?.flexDirection ?? 'column').toBe('column');
      const caption = within(header).getByTestId(`filters.group.${key}.meta`);
      expect(caption).toHaveTextContent(text);
      // Website FilterGroup subtitle: text-[11px] muted (client review 2026-12-12; was 12).
      expect(StyleSheet.flatten(caption.props.style)).toMatchObject({
        fontSize: fontSizes.xs.fontSize,
        color: colors.mutedForeground,
      });
    }
  });

  // D32 R2 (issue 17): no "₹0+ LPA minimum" next to "Any". Review 2026-12-19: Salary was the only group without a
  // caption, so its row sat differently; at "Any" it now says what the stepper sets.
  it('the salary caption says "Minimum LPA" while the stepper says "Any", the amount once a minimum is set', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    expect(screen.getByTestId('filters.salary.value')).toHaveTextContent('Any');
    expect(screen.getByTestId('filters.group.salary.meta')).toHaveTextContent('Minimum LPA');
    expect(screen.queryByText('₹0+ LPA minimum')).toBeNull();
    await fireEvent.press(screen.getByTestId('filters.salary.plus'));
    expect(screen.getByTestId('filters.group.salary.meta')).toHaveTextContent('₹2+ LPA minimum');
  });

  it('the steppers stop at the website ranges: 0-15 years and 0-50 LPA', async () => {
    installJobsBackend({ jobs: [nurse] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    expect(screen.getByTestId('filters.exp.minus')).toBeDisabled();
    expect(screen.getByTestId('filters.salary.minus')).toBeDisabled();
    for (let i = 0; i < 20; i++) await fireEvent.press(screen.getByTestId('filters.exp.plus'));
    expect(screen.getByTestId('filters.exp.value')).toHaveTextContent('15+ yrs');
    expect(screen.getByTestId('filters.exp.plus')).toBeDisabled();
    for (let i = 0; i < 30; i++) await fireEvent.press(screen.getByTestId('filters.salary.plus'));
    expect(screen.getByTestId('filters.salary.value')).toHaveTextContent('₹50+ LPA');
    expect(screen.getByTestId('filters.salary.plus')).toBeDisabled();
  }, 20_000); // about 40 button presses: close to the 5 s default when the laptop is busy

  it('sort by salary and by profile relevance', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    await fireEvent.press(screen.getByTestId('filters.sort.salary'));
    await fireEvent.press(screen.getByTestId('filters.done'));
    expect(ids()).toEqual(['d1', 'n1', 't1']);

    await openFilters();
    await fireEvent.press(screen.getByTestId('filters.sort.relevance'));
    await fireEvent.press(screen.getByTestId('filters.done'));
    expect(ids()).toEqual(['d1', 'n1', 't1']);
  });

  it('the Filters button shows how many are active', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    expect(screen.getByTestId('search.filters')).toHaveAccessibleName('Filters');
    await openFilters();
    await fireEvent.press(screen.getByTestId('filters.type.Locum'));
    await fireEvent.press(screen.getByTestId('filters.sort.salary'));
    await fireEvent.press(screen.getByTestId('filters.done'));
    expect(screen.getByTestId('search.filters')).toHaveAccessibleName('Filters, 2 active');
  });

  it('Reset filters clears filters and sort but keeps the typed text', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'a');
    await openFilters();
    await fireEvent.press(screen.getByTestId('filters.type.Locum'));
    expect(screen.getByText('1 applied')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('filters.reset'));
    expect(screen.getByText('No filters applied')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('filters.close'));
    expect(screen.getByTestId('search.query').props.value).toBe('a');
  });

  it('filters stay when switching tabs', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    await fireEvent.press(screen.getByTestId('filters.type.Locum'));
    await fireEvent.press(screen.getByTestId('filters.done'));
    await act(async () => router.navigate('/profile'));
    await screen.findByTestId('profile.screen');
    await act(async () => router.navigate('/search'));
    await screen.findByTestId('search.screen');
    await waitFor(() => expect(ids()).toEqual(['d1']));
    expect(screen.getByTestId('search.filters')).toHaveAccessibleName('Filters, 1 active');
  });
});

// Client review 2026-12-12 (s22, s23): website FilterSidebar groups with a brand-soft icon tile, a small uppercase title
// and an 11-pt subtitle, and an outline Reset. D36 item 22: the header is plain ("Filters"), without the stat tiles.
describe('Search: filter sheet looks like the website panel', () => {
  // D36 item 22 (client 2026-12-20): a plain "Filters" title with Reset; no "Premium" gradient header, no stat tiles.
  it('a plain white header: "Filters", the applied count and the close button; no gradient, no tiles', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    const header = screen.getByTestId('filters.header');
    expect(header.props.colors).toBeUndefined();
    expect(StyleSheet.flatten(header.props.style).backgroundColor).toBe(colors.surface);
    expect(within(header).getByRole('header', { name: 'Filters' })).toBeOnTheScreen();
    expect(within(header).getByTestId('filters.summary')).toHaveTextContent('No filters applied');
    expect(within(header).getByTestId('filters.close')).toBeOnTheScreen();
    expect(screen.queryByText('Premium filters')).not.toBeOnTheScreen();
    expect(screen.queryByText('Refine search')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('filters.insights')).not.toBeOnTheScreen();
    expect(screen.getByTestId('filters.reset')).toBeOnTheScreen();
  });

  // Found on the phone (2026-12-20, 320 pt, font scale 2): the Experience stepper squeezed its title into "EXP/ERIE".
  // At large text a stepper goes on its own row under its title.
  it('at large text the steppers drop under their titles', async () => {
    const dims = jest
      .spyOn(Dimensions, 'get')
      .mockImplementation(() => ({ width: 320, height: 640, scale: 2, fontScale: 2 }));
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    // A wider flex basis alone did not wrap the stepper on the phone (still "EXP/ERIE/NCE", 2026-12-20), so at large
    // text the stepper is drawn on its own row under the title, outside the title row.
    for (const id of ['exp', 'salary']) {
      expect(
        within(screen.getByTestId(`filters.group.${id}.top`)).queryByTestId(`filters.${id}.plus`),
      ).toBeNull();
      expect(
        within(screen.getByTestId(`filters.group.${id}`)).getByTestId(`filters.${id}.plus`),
      ).toBeOnTheScreen();
    }
    dims.mockRestore();
  });

  it('the Experience and Salary steppers sit on their group title row, on the right', async () => {
    // Normal text size (the test default is font scale 2, where the steppers drop under their titles; test above).
    const dims = jest
      .spyOn(Dimensions, 'get')
      .mockImplementation(() => ({ width: 360, height: 800, scale: 3, fontScale: 1 }));
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    expect(
      within(screen.getByTestId('filters.group.exp.top')).getByTestId('filters.exp.plus'),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('filters.group.salary.top')).getByTestId('filters.salary.plus'),
    ).toBeOnTheScreen();
    dims.mockRestore();
  });

  // Round 2 review (s22): SALARY (no caption at "Any") floated at the top of its 36-pt tile; the header text is centred
  // on the tile, and the header casts a soft shadow so chips do not scroll under a hard square cut.
  it('group titles are centred on their icon tile; the header has a soft bottom shadow', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    for (const key of ['sort', 'salary']) {
      const row = screen.getByTestId(`filters.group.${key}.top`);
      expect(StyleSheet.flatten(row.props.style)).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
      });
    }
    expect(StyleSheet.flatten(screen.getByTestId('filters.header').props.style).boxShadow).toBe(shadows.soft);
  });

  it('each group has an icon tile and a small uppercase title; Reset is an outline button', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    for (const key of ['sort', 'location', 'exp', 'salary', 'type']) {
      expect(screen.getByTestId(`filters.group.${key}.icon`)).toBeOnTheScreen();
      const title = StyleSheet.flatten(screen.getByTestId(`filters.group.${key}.title`).props.style);
      expect(title).toMatchObject({ fontSize: fontSizes.sm.fontSize, textTransform: 'uppercase' });
    }
    expect(StyleSheet.flatten(screen.getByTestId('filters.reset').props.style)).toMatchObject({
      backgroundColor: colors.surface,
      borderColor: colors.border,
    });
  });
});

describe('Search: active filters', () => {
  it('no active filters: no chips and no Clear all under the Filters button', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    expect(screen.queryByTestId('search.active')).toBeNull();
    expect(screen.queryByTestId('search.clearFilters')).toBeNull();
  });

  it('each active filter shows as a chip in website order; tapping one removes only that filter', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await openFilters();
    await fireEvent.press(screen.getByTestId('filters.city.Kolkata'));
    await fireEvent.press(screen.getByTestId('filters.city.Bengaluru'));
    await fireEvent.press(screen.getByTestId('filters.type.Locum'));
    await fireEvent.press(screen.getByTestId('filters.exp.plus'));
    await fireEvent.press(screen.getByTestId('filters.salary.plus'));
    await fireEvent.press(screen.getByTestId('filters.sort.salary'));
    await fireEvent.press(screen.getByTestId('filters.done'));

    const row = screen.getByTestId('search.active');
    const labels = within(row)
      .queryAllByTestId(/^search\.active\.[^.]+(\.[^.]+)?\.label$/)
      .map((n) => n.props.children);
    // Review 2026-12-20: Kolkata and Bengaluru have quick chips above (selected there), so the row does not repeat them.
    expect(labels).toEqual(['Locum', '1+ yrs', '₹2+ LPA', 'Salary high to low']);
    expect(screen.getByTestId('search.quick.city.Kolkata')).toBeSelected();
    expect(screen.getByTestId('search.quick.city.Bengaluru')).toBeSelected();
    expect(screen.getByTestId('search.active.type.Locum')).toHaveAccessibleName('Locum, tap to remove');
    expect(ids()).toEqual(['d1']);

    await fireEvent.press(screen.getByTestId('search.active.type.Locum'));
    expect(screen.queryByTestId('search.active.type.Locum')).toBeNull();
    expect(screen.getByTestId('search.filters')).toHaveAccessibleName('Filters, 5 active');
    expect(ids()).toEqual(['d1', 'n1']);

    await fireEvent.press(screen.getByTestId('search.active.sort.remove'));
    await fireEvent.press(screen.getByTestId('search.active.exp'));
    await fireEvent.press(screen.getByTestId('search.active.salary'));
    expect(screen.getByTestId('search.filters')).toHaveAccessibleName('Filters, 2 active');
    expect(ids()).toEqual(['d1', 'n1']);
  });

  it('Clear all resets filters and sort, keeps the typed text and the category', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'a');
    await openFilters();
    await fireEvent.press(screen.getByTestId('filters.type.Locum'));
    await fireEvent.press(screen.getByTestId('filters.sort.salary'));
    await fireEvent.press(screen.getByTestId('filters.done'));
    await act(async () => {
      const { useFilterStore } = jest.requireActual('@/features/jobs/filterStore');
      useFilterStore.getState().setCategory('Doctors');
    });
    const clear = screen.getByTestId('search.clearFilters');
    expect(clear).toHaveTextContent('Clear all');
    await fireEvent.press(clear);
    expect(screen.queryByTestId('search.active')).toBeNull();
    expect(screen.getByTestId('search.filters')).toHaveAccessibleName('Filters');
    expect(screen.getByTestId('search.query').props.value).toBe('a');
    expect(screen.getByTestId('search.category')).toBeOnTheScreen();
  });
});

describe('Search: category from Home', () => {
  it('a chosen category shows as a chip and filters; tapping it clears', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await act(async () => {
      const { useFilterStore } = jest.requireActual('@/features/jobs/filterStore');
      useFilterStore.getState().setCategory('Doctors');
    });
    expect(ids()).toEqual(['d1']);
    const chip = screen.getByTestId('search.category');
    expect(within(chip).getByText('Doctors')).toBeOnTheScreen();
    expect(chip).toHaveAccessibleName('Doctors, tap to remove');
    await fireEvent.press(chip);
    expect(screen.queryByTestId('search.category')).not.toBeOnTheScreen();
    expect(ids()).toEqual(['d1', 'n1', 't1']);
  });
});

describe('Search: opening and saving', () => {
  it('opens a job', async () => {
    installJobsBackend({ jobs: [nurse] });
    const app = await searchAll();
    await fireEvent.press(await screen.findByTestId('job.open.n1'));
    await waitFor(() => expect(app.getPathname()).toBe('/job/n1'));
  });

  it('saves a job from the results', async () => {
    const backend = installJobsBackend({ jobs: [nurse] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.press(screen.getByTestId('job.save.n1'));
    expect(await screen.findByText('Job saved')).toBeOnTheScreen();
    expect(backend.saved).toHaveLength(1);
  });
});

describe('Search: states', () => {
  it('loading: skeletons', async () => {
    installJobsBackend({ jobs: [nurse] });
    server.use(
      http.get(`${API}/api/jobs`, async () => {
        await new Promise((r) => setTimeout(r, 200));
        return HttpResponse.json([nurse]);
      }),
    );
    await searchAll();
    expect(screen.getByTestId('search.loading')).toBeOnTheScreen();
    expect(await screen.findByTestId('job.card.n1')).toBeOnTheScreen();
  });

  it('error: Try Again', async () => {
    installJobsBackend({ jobs: [nurse] });
    let fail = true;
    server.use(
      http.get(`${API}/api/jobs`, () =>
        fail ? HttpResponse.json({ error: 'x' }, { status: 500 }) : HttpResponse.json([nurse]),
      ),
    );
    await searchAll();
    expect(await screen.findByTestId('search.error')).toBeOnTheScreen();
    fail = false;
    await fireEvent.press(screen.getByTestId('search.error.retry'));
    expect(await screen.findByTestId('job.card.n1')).toBeOnTheScreen();
  });

  it('no jobs at all: "No open positions yet"', async () => {
    installJobsBackend({ jobs: [] });
    await searchAll();
    expect(await screen.findByText('No open positions yet')).toBeOnTheScreen();
  });

  it('the text fields stay usable while the list loads', async () => {
    installJobsBackend({ jobs: [nurse] });
    await searchAll();
    expect(screen.getByTestId('search.query')).toBeOnTheScreen();
    expect(screen.getByTestId('search.city')).toBeOnTheScreen();
  });
});

// Round 2 review (s20 vs s03): the first card nearly touched "Showing N of N verified roles" on Search (about 7 pt)
// while Home leaves 12 pt (listHeading paddingBottom).
describe('Search: results heading spacing', () => {
  it('leaves the same 12-pt gap under the heading as Home', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    expect(StyleSheet.flatten(screen.getByTestId('search.heading').props.style).paddingBottom).toBe(12);
  });
});

// D36 (client approved the app-ideas doc, 2026-12-20).
describe('Search: ready to type (D36 item 4)', () => {
  it('with nothing searched: the role field takes the keyboard, popular roles and "See all jobs"; no list yet', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech, { ...nurse, id: 'n2' }] });
    await search();
    expect(await screen.findByTestId('search.ready')).toBeOnTheScreen();
    expect(screen.getByTestId('search.query').props.autoFocus).toBe(true);
    // Popular roles: the most posted roles first.
    const popular = await screen.findByTestId('search.popular');
    expect(within(popular).getAllByTestId(/^search\.popular\.role\./)[0]).toHaveTextContent('Staff Nurse');
    expect(screen.queryByTestId('job.card.n1')).not.toBeOnTheScreen();
    expect(screen.getByTestId('search.browseAll')).toBeOnTheScreen();
  });

  it('"See all jobs" shows every job', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await search();
    await fireEvent.press(await screen.findByTestId('search.browseAll'));
    expect(await screen.findByTestId('job.card.n1')).toBeOnTheScreen();
    expect(screen.getByTestId('job.card.t1')).toBeOnTheScreen();
    expect(screen.queryByTestId('search.ready')).not.toBeOnTheScreen();
  });

  it('a popular role searches for it and is remembered as a recent search', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await search();
    await fireEvent.press(await screen.findByTestId('search.popular.role.Cardiologist'));
    expect(await screen.findByTestId('job.card.d1')).toBeOnTheScreen();
    expect(screen.queryByTestId('job.card.n1')).not.toBeOnTheScreen();
    expect(screen.getByTestId('search.query').props.value).toBe('Cardiologist');
    // Clear the field: ready to type again, with the recent search on top.
    await fireEvent.changeText(screen.getByTestId('search.query'), '');
    const recent = await screen.findByTestId('search.recent');
    expect(within(recent).getByTestId('search.recent.0')).toHaveTextContent('Cardiologist');
  });

  it('pressing search on the keyboard remembers the text; a recent search runs it again', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await search();
    await screen.findByTestId('search.ready');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'lab');
    await fireEvent(screen.getByTestId('search.query'), 'submitEditing');
    await fireEvent.changeText(screen.getByTestId('search.query'), '');
    await fireEvent.press(await screen.findByTestId('search.recent.0'));
    expect(screen.getByTestId('search.query').props.value).toBe('lab');
    expect(await screen.findByTestId('job.card.t1')).toBeOnTheScreen();
  });

  it('coming back with kept search fields (e.g. after applying) shows the results, without the keyboard', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    useFilterStore.getState().setCity('Pune');
    await search();
    expect(await screen.findByTestId('job.card.t1')).toBeOnTheScreen();
    expect(screen.queryByTestId('job.card.n1')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('search.ready')).not.toBeOnTheScreen();
    expect(screen.getByTestId('search.query').props.autoFocus).toBeFalsy();
  });
});

describe('Search: All · Govt · International tabs (D36 item 5)', () => {
  it('the tabs switch between jobs, government and international listings, without stats strips', async () => {
    installJobsBackend({
      jobs: [nurse],
      gov: [
        {
          id: 'g1',
          examAuthority: 'AIIMS Delhi',
          name: 'Nursing Officer',
          lastDate: null,
          link: 'https://aiims.edu',
        },
      ],
    });
    await search();
    expect(screen.getByTestId('search.tab.all')).toBeSelected();
    await fireEvent.press(screen.getByTestId('search.tab.gov'));
    expect(await screen.findByTestId('gov.card.g1')).toBeOnTheScreen();
    expect(screen.getByTestId('search.tab.gov')).toBeSelected();
    expect(screen.queryByTestId('gov.hero')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('gov.stats')).not.toBeOnTheScreen();
    expect(screen.getByTestId('gov.disclaimer')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('search.tab.intl'));
    expect(await screen.findByTestId('intl.search')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('search.tab.all'));
    expect(await screen.findByTestId('search.card')).toBeOnTheScreen();
  });

  it('the tab stays when switching app tabs', async () => {
    installJobsBackend({ jobs: [nurse] });
    await search();
    await fireEvent.press(screen.getByTestId('search.tab.intl'));
    await act(async () => router.navigate('/'));
    await screen.findByTestId('home.screen');
    await act(async () => router.navigate('/search'));
    expect(await screen.findByTestId('intl.search')).toBeOnTheScreen();
  });
});

describe('Search: quick filter chips (D36 item 21) and no counters (D36 items 28, 1)', () => {
  it('one-tap chips above the results: Full-time, Part-time, the busiest cities and 10+ LPA', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await search();
    await fireEvent.press(await screen.findByTestId('search.browseAll'));
    await screen.findByTestId('job.card.n1');
    const quick = screen.getByTestId('search.quick');
    for (const id of ['type.Full-time', 'type.Part-time', 'salary']) {
      expect(within(quick).getByTestId(`search.quick.${id}`)).toBeOnTheScreen();
    }
    expect(within(quick).getByTestId('search.quick.salary')).toHaveTextContent('₹10+ LPA');
    await fireEvent.press(screen.getByTestId('search.quick.type.Part-time'));
    expect(ids()).toEqual(['t1']);
    expect(screen.getByTestId('search.quick.type.Part-time')).toBeSelected();
    await fireEvent.press(screen.getByTestId('search.quick.type.Part-time'));
    await fireEvent.press(screen.getByTestId('search.quick.salary'));
    expect(ids()).toEqual(['d1']);
    await fireEvent.press(screen.getByTestId('search.quick.salary'));
    await fireEvent.press(screen.getByTestId('search.quick.city.Pune'));
    expect(ids()).toEqual(['t1']);
  });

  it('no "Showing n of m" counter and no website footer under the results', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await search();
    await fireEvent.press(await screen.findByTestId('search.browseAll'));
    await screen.findByTestId('job.card.n1');
    expect(screen.queryByTestId('search.count')).not.toBeOnTheScreen();
    expect(screen.queryByText(/Showing \d+ of/)).not.toBeOnTheScreen();
    expect(screen.queryByTestId('search.appFooter')).not.toBeOnTheScreen();
  });
});

// Review of the D36 build (2026-12-20): fixes from the UX and code reviews.
describe('Search: review fixes (D36)', () => {
  it('the role and city picked at first start are defaults, not a search: Search still opens ready to type', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    useFirstRun.setState({ status: 'done', prefs: { category: 'Technicians', city: 'Pune' }, opened: false });
    useFilterStore.getState().setCategory('Technicians');
    useFilterStore.getState().setCity('Pune');
    await search();
    expect(await screen.findByTestId('search.ready')).toBeOnTheScreen();
    // The city is there to search in, as a starting point.
    expect(screen.getByTestId('search.city').props.value).toBe('Pune');
    // Anything else is a search: a typed role shows results (still for the picked role, shown as its chip).
    expect(screen.getByTestId('search.category')).toHaveTextContent('Technicians');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'lab');
    expect(await screen.findByTestId('job.card.t1')).toBeOnTheScreen();
  });

  it('after applying (Search opened with applied=1) nothing searched: ready, but no keyboard over the toast', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await startSignedIn('/search?applied=1', 'search.screen');
    expect(await screen.findByTestId('search.ready')).toBeOnTheScreen();
    expect(screen.getByTestId('search.query').props.autoFocus).toBeFalsy();
  });

  it('eager tabs (D37): Search mounted at sign-in, first seen after an apply: still no keyboard over the toast', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await startSignedIn('/', 'home.screen');
    await act(async () => leaveToSearch());
    expect(await screen.findByTestId('search.ready')).toBeOnTheScreen();
    expect(screen.getByTestId('search.query').props.autoFocus).toBeFalsy();
  });

  it('eager tabs (D37): Search mounted at sign-in, first opened from the drawer: ready to type with the keyboard', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await startSignedIn('/', 'home.screen');
    await act(async () => router.navigate('/search'));
    expect(await screen.findByTestId('search.ready')).toBeOnTheScreen();
    expect(screen.getByTestId('search.query').props.autoFocus).toBe(true);
  });

  it('coming back to results does not replay the unroll or remount the fields (stale state bug)', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await search();
    await screen.findByTestId('search.ready');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'nurse');
    await screen.findByTestId('job.card.n1');
    const field = screen.getByTestId('search.query');
    await act(async () => router.navigate('/'));
    await screen.findByTestId('home.screen');
    await act(async () => router.navigate('/search'));
    await screen.findByTestId('job.card.n1');
    expect(screen.getByTestId('search.query')).toBe(field);
    expect(screen.getByTestId('search.query').props.autoFocus).toBeFalsy();
  });

  it("Home's search pill opens Search ready to type with the keyboard, also when Search was open before", async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await startSignedIn('/', 'home.screen');
    await fireEvent.press(await screen.findByTestId('home.search'));
    expect(await screen.findByTestId('search.ready')).toBeOnTheScreen();
    expect(screen.getByTestId('search.query').props.autoFocus).toBe(true);
  });

  it('tapping the Search tab while on "See all jobs" goes back to ready to type', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.press(screen.getByTestId('tabs.search'));
    expect(await screen.findByTestId('search.ready')).toBeOnTheScreen();
  });

  it('ready screen: placeholders while the jobs load, the offline line without network', async () => {
    installJobsBackend({ jobs: [nurse] });
    server.use(
      http.get(`${API}/api/jobs`, async () => {
        await new Promise((r) => setTimeout(r, 400));
        return HttpResponse.json([nurse]);
      }),
    );
    await search();
    expect(await screen.findByTestId('search.popular.loading')).toBeOnTheScreen();
    expect(await screen.findByTestId('search.popular')).toBeOnTheScreen();
    expect(screen.queryByTestId('search.popular.loading')).not.toBeOnTheScreen();
  });

  it('recent searches can be cleared', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await search();
    await fireEvent.press(await screen.findByTestId('search.popular.role.Cardiologist'));
    await fireEvent.changeText(screen.getByTestId('search.query'), '');
    await fireEvent.press(await screen.findByTestId('search.recent.clear'));
    expect(screen.queryByTestId('search.recent')).not.toBeOnTheScreen();
    expect(useHistoryStore.getState().searches).toEqual([]);
  });

  it('a quick chip is not repeated as an active-filter chip under it', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.press(screen.getByTestId('search.quick.type.Part-time'));
    await fireEvent.press(screen.getByTestId('search.quick.salary'));
    await fireEvent.press(screen.getByTestId('search.quick.city.Pune'));
    expect(screen.queryByTestId('search.active')).not.toBeOnTheScreen();
    // A filter from the panel that has no quick chip still shows there.
    await act(async () => useFilterStore.getState().setMinExp(3));
    expect(await screen.findByTestId('search.active')).toBeOnTheScreen();
  });

  it('the results heading: "All jobs" for everything, "Results" for a search', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    expect(await screen.findByTestId('search.heading')).toHaveTextContent('All jobs');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'nurse');
    expect(screen.getByTestId('search.heading')).toHaveTextContent('Results');
  });
});

// Client 2026-12-21: "if person is typing Bangalore but actually it's Bengaluru then also it should come - means most
// perfect or close match to it", and "auto suggestions should come as placeholder and go, then a new suggestion".
describe('Search: close matches and rotating hints (client 2026-12-21)', () => {
  const hidden = { includeHiddenElements: true } as const;

  it('an old place name finds the current one, in either field, with no note (it is the same place)', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.changeText(screen.getByTestId('search.city'), 'Bangalore');
    expect(ids()).toEqual(['d1']);
    expect(screen.queryByTestId('search.correctedTerm')).not.toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('search.city'), '');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'nurse calcutta');
    expect(ids()).toEqual(['n1']);
  });

  it('a misspelt role: the nearest known one is shown, with "Showing results for" and a way to search the typed text', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'Cardiolgist');
    expect(ids()).toEqual(['d1']);
    const note = await screen.findByTestId('search.correctedTerm');
    expect(note).toHaveTextContent(/^Showing results for "Cardiologist"/);
    expect(within(note).getByTestId('search.correctedTerm.literal')).toHaveTextContent(
      'Search for "Cardiolgist" instead',
    );
    expect(screen.queryByTestId('search.empty')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('search.correctedTerm.literal'));
    expect(ids()).toEqual([]);
    expect(await screen.findByText('No matches')).toBeOnTheScreen();
    expect(screen.queryByTestId('search.correctedTerm')).not.toBeOnTheScreen();

    // Typing again starts afresh.
    await fireEvent.changeText(screen.getByTestId('search.query'), 'Cardiolgy');
    expect(await screen.findByTestId('search.correctedTerm')).toHaveTextContent(/^Showing results for "Cardiology"/);
    expect(ids()).toEqual(['d1']);
  });

  it('a misspelt city: corrected against the cities of the loaded jobs; both fields when both are wrong', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.changeText(screen.getByTestId('search.city'), 'Kolkota');
    expect(ids()).toEqual(['n1']);
    expect(await screen.findByTestId('search.correctedTerm')).toHaveTextContent(/^Showing results for "Kolkata"/);
    await fireEvent.changeText(screen.getByTestId('search.query'), 'nuse');
    expect(ids()).toEqual(['n1']);
    expect(await screen.findByTestId('search.correctedTerm')).toHaveTextContent(
      /^Showing results for "Nurse" in "Kolkata"/,
    );
  });

  it('nothing close: the plain "No matches"', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'qqqqqq');
    expect(await screen.findByText('No matches')).toBeOnTheScreen();
    expect(screen.queryByTestId('search.correctedTerm')).not.toBeOnTheScreen();
  });

  it('the empty role field rotates hints built from the jobs; the placeholder and label stay the website text', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await searchAll();
    await screen.findByTestId('job.card.n1');
    const hint = screen.getByTestId('search.query.hint.text', hidden);
    // Roles posted once each: alphabetical.
    expect(hint).toHaveTextContent("Try 'Cardiologist'");
    expect(screen.getByTestId('search.query').props.placeholder).toBe('Role or specialty');
    expect(screen.getByTestId('search.query').props.accessibilityLabel).toBe('Role or specialty');
    // Typing hides it.
    await fireEvent.changeText(screen.getByTestId('search.query'), 'x');
    expect(screen.queryByTestId('search.query.hint', hidden)).not.toBeOnTheScreen();
  });

  // Perf review 2026-12-25: tabs mount eagerly (D37 item 6), so without a pause the hint kept rotating under Home.
  it('the hint stands still while the Search tab is not on screen and rotates once it is', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await startSignedIn('/', 'home.screen');
    const text = () => screen.getByTestId('search.query.hint.text', hidden);
    await waitFor(() => expect(text()).toHaveTextContent("Try 'Cardiologist'"));
    // renderRouter runs on fake timers: a whole rotation period passes with Home in front and the hint has not moved.
    const period = async () => {
      await act(async () => {
        jest.advanceTimersByTime(ROTATE_MS + SWAP_MS);
      });
    };
    await period();
    expect(text()).toHaveTextContent("Try 'Cardiologist'");
    await act(async () => {
      router.navigate('/search');
    });
    await screen.findByTestId('search.screen');
    await period();
    expect(text()).toHaveTextContent("Try 'Lab Technician'");
  });

  it('a recent search comes first in the hints', async () => {
    installJobsBackend({ jobs: [nurse, doctor, tech] });
    await search();
    await screen.findByTestId('search.ready');
    await fireEvent.changeText(screen.getByTestId('search.query'), 'lab');
    await fireEvent(screen.getByTestId('search.query'), 'submitEditing');
    await fireEvent.changeText(screen.getByTestId('search.query'), '');
    await screen.findByTestId('search.recent');
    expect(screen.getByTestId('search.query.hint.text', hidden)).toHaveTextContent("Try 'lab'");
  });
});
