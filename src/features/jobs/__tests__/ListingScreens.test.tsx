import { onlineManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import * as Network from 'expo-network';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import * as WebBrowser from 'expo-web-browser';
import { delay, http, HttpResponse } from 'msw';
import { processColor, StyleSheet } from 'react-native';

import { appRoutes } from '@/test/appRoutes';
import { govJob, intlJob } from '@/test/fixtures/jobs';
import { API } from '@/test/msw/handlers';
import { installJobsBackend } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, fontSizes, gradients, radius, shadows } from '@/theme/tokens';

import { formatDate } from '../logic/deadline';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'cancel' })),
}));

const DAY = 24 * 60 * 60 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString();

const aiims = {
  ...govJob,
  id: 'g1',
  examAuthority: 'AIIMS',
  name: 'Nursing Officer Recruitment',
  lastDate: inDays(30),
};
const upsc = {
  ...govJob,
  id: 'g2',
  examAuthority: 'UPSC',
  name: 'Medical Officer',
  lastDate: inDays(3),
  link: 'https://upsc.gov.in/x',
};
const old = {
  ...govJob,
  id: 'g3',
  examAuthority: 'State PSC',
  name: 'Staff Nurse Exam',
  lastDate: inDays(-5),
};
const open = { ...govJob, id: 'g4', examAuthority: 'ESIC', name: 'Specialist', lastDate: null };

const uk = { ...intlJob, id: 'i1', lastDate: inDays(40) };
const uae = {
  ...intlJob,
  id: 'i2',
  jobPosition: 'Pharmacist',
  specialty: 'Retail',
  city: 'Dubai',
  country: 'UAE',
  countryFlag: '🇦🇪',
  payscale: 'AED 8k',
  qualification: 'B.Pharm',
  license: 'DHA',
  visaSponsorship: 'Employer',
  applyLink: 'https://uae.example/apply',
  lastDate: inDays(2),
};
const expiredIntl = {
  ...intlJob,
  id: 'i3',
  jobPosition: 'Old role',
  country: 'Ireland',
  countryFlag: '🇮🇪',
  lastDate: inDays(-9),
};

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
  jest.mocked(WebBrowser.openBrowserAsync).mockClear();
});
afterEach(() => {
  jest
    .mocked(Network.getNetworkStateAsync)
    .mockResolvedValue({ isConnected: true, isInternetReachable: true } as never);
  onlineManager.setOnline(true);
});

describe('Government jobs', () => {
  const gov = () => startSignedIn('/gov-jobs', 'gov.screen');

  it('subtitle, stats strip and a row per listing', async () => {
    installJobsBackend({ gov: [aiims, upsc, old, open] });
    await gov();
    expect(
      await screen.findByText('Latest notifications — AIIMS, UPSC, State PSC, and more.'),
    ).toBeOnTheScreen();
    // D32: the native stack header carries "Government jobs & exams"; the dark in-content hero and its title are gone.
    expect(screen.queryByRole('header', { name: '🏛️ Government Jobs & Exams' })).toBeNull();
    await screen.findByTestId('gov.card.g1');
    const stats = within(screen.getByTestId('gov.stats'));
    expect(stats.getByText('Total Listings')).toBeOnTheScreen();
    expect(stats.getByTestId('gov.stat.total')).toHaveTextContent('4');
    expect(stats.getByTestId('gov.stat.deadline')).toHaveTextContent('3');
    expect(stats.getByText('With Deadline')).toBeOnTheScreen();
    expect(stats.getByTestId('gov.stat.open')).toHaveTextContent('1');
    expect(stats.getByText('Open-ended')).toBeOnTheScreen();
    expect(screen.getByTestId('gov.footer')).toHaveTextContent(
      'Showing 4 of 4 government listings Managed by ApronHanger',
    );
  });

  // Rounds 2-4: every no-break trick moved the wrap somewhere new ("ApronHanger" alone, a hanging "·", then
  // "government / listings"). Two plain lines never wrap badly at 360 pt.
  it('the footer is two lines: the count, then "Managed by ApronHanger"', async () => {
    installJobsBackend({ gov: [aiims, upsc] });
    await gov();
    await screen.findByTestId('gov.card.g1');
    expect(String(screen.getByTestId('gov.footer').props.children)).toBe(
      'Showing 2 of 2 government listings\nManaged by ApronHanger',
    );
  });

  it('D33: the website hero band (green gradient) holds the subtitle and the stats; rows are separate cards', async () => {
    installJobsBackend({ gov: [aiims, upsc] });
    await gov();
    await screen.findByTestId('gov.card.g1');
    const hero = screen.getByTestId('gov.hero');
    expect(hero).toHaveProp(
      'colors',
      gradients.gov.colors.map((c) => processColor(c)),
    );
    expect(
      within(hero).getByText('Latest notifications — AIIMS, UPSC, State PSC, and more.'),
    ).toBeOnTheScreen();
    expect(within(hero).getByTestId('gov.stats')).toBeOnTheScreen();
    expect(StyleSheet.flatten(within(hero).getByTestId('gov.stat.total').props.style)).toMatchObject({
      color: colors.primaryForeground,
    });
    expect(StyleSheet.flatten(screen.getByTestId('gov.card.g1').props.style)).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderColor: colors.cardEdge,
      boxShadow: shadows.card,
      marginHorizontal: 16,
      marginBottom: 12,
    });
    expect(
      StyleSheet.flatten(screen.getByTestId('gov.card.g1').props.style).borderBottomColor,
    ).toBeUndefined();
  });

  it('a row shows authority, name, deadline and the "View / Apply" link button', async () => {
    installJobsBackend({ gov: [aiims] });
    await gov();
    const card = within(await screen.findByTestId('gov.card.g1'));
    expect(card.getByText('AIIMS')).toBeOnTheScreen();
    expect(card.getByText('Nursing Officer Recruitment')).toBeOnTheScreen();
    expect(card.getByText(formatDate(aiims.lastDate))).toBeOnTheScreen();
    // Client review 2026-12-12: the website "View / Apply" pill again (D32 had an icon); the spoken label is unchanged.
    const link = card.getByRole('button', { name: 'View / Apply, AIIMS' });
    expect(link).toBeOnTheScreen();
    expect(link).toBeEnabled();
  });

  it('deadline: 7 days or fewer shows "{n}d left", past shows "Expired · date", none shows "No deadline"', async () => {
    installJobsBackend({ gov: [upsc, old, open] });
    await gov();
    expect(within(await screen.findByTestId('gov.card.g2')).getByText('3d left')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('gov.card.g3')).getByText(`Expired · ${formatDate(old.lastDate)}`),
    ).toBeOnTheScreen();
    expect(within(screen.getByTestId('gov.card.g4')).getByText('No deadline')).toBeOnTheScreen();
  });

  it('"View / Apply" opens the link in the in-app browser', async () => {
    installJobsBackend({ gov: [upsc] });
    await gov();
    await fireEvent.press(await screen.findByTestId('gov.apply.g2'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://upsc.gov.in/x');
  });

  // Client review 2026-12-12 (s90): only a small icon; the website has a green "View / Apply ↗" pill (grey once expired),
  // the authority in a maroon building tile at 13/600 and the exam name at 13.
  it('each row has the website "View / Apply" pill (green, raised; grey when expired) and the authority tile', async () => {
    installJobsBackend({ gov: [upsc, old] });
    await gov();
    const live = await screen.findByTestId('gov.apply.g2');
    expect(live).toHaveTextContent('View / Apply');
    expect(screen.getByTestId('gov.apply.g2.fill')).toHaveProp(
      'colors',
      gradients.govApply.colors.map((c) => processColor(c)),
    );
    expect(StyleSheet.flatten(live.props.style).boxShadow).toBeTruthy();
    const expired = screen.getByTestId('gov.apply.g3');
    expect(expired).toHaveTextContent('View / Apply');
    expect(screen.queryByTestId('gov.apply.g3.fill')).toBeNull();
    expect(StyleSheet.flatten(expired.props.style).backgroundColor).toBe(colors.fill);
    expect(screen.getByTestId('gov.tile.g2')).toBeOnTheScreen();
    expect(StyleSheet.flatten(within(screen.getByTestId('gov.card.g2')).getByText(upsc.name).props.style).fontSize).toBe(13);
  });

  // Round 5 review (s90): website gov-jobs.tsx:400-402 keeps the authority dark on an expired listing; only the
  // deadline and the button change.
  it('an expired listing keeps its authority name dark', async () => {
    installJobsBackend({ gov: [upsc, old] });
    await gov();
    const card = await screen.findByTestId('gov.card.g3');
    expect(StyleSheet.flatten(within(card).getByText('State PSC').props.style).color).toBe(colors.foreground);
  });

  it('the search is a line in a white website card, and the website footer closes the page', async () => {
    installJobsBackend({ gov: [aiims] });
    await gov();
    await screen.findByTestId('gov.card.g1');
    expect(StyleSheet.flatten(screen.getByTestId('gov.search.card').props.style)).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      boxShadow: shadows.card,
    });
    expect(StyleSheet.flatten(screen.getByTestId('gov.search.field').props.style).backgroundColor).toBe('transparent');
    expect(screen.getByTestId('gov.appFooter')).toBeOnTheScreen();
  });

  // s90: "More" on its own line under the text left a tall empty band in the note; it now ends the text's row.
  it('the disclaimer "More" sits beside the text, not on a line of its own', async () => {
    installJobsBackend({ gov: [aiims] });
    await gov();
    await screen.findByTestId('gov.card.g1');
    expect(StyleSheet.flatten(screen.getByTestId('gov.disclaimer.body').props.style)).toMatchObject({
      flexDirection: 'row',
    });
    expect(within(screen.getByTestId('gov.disclaimer.body')).getByTestId('gov.disclaimer.toggle')).toBeOnTheScreen();
  });

  it('an expired listing cannot be opened', async () => {
    installJobsBackend({ gov: [old] });
    await gov();
    const button = await screen.findByTestId('gov.apply.g3');
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  });

  it('a link that is not http(s) is never opened', async () => {
    installJobsBackend({ gov: [{ ...aiims, link: 'javascript:alert(1)' }] });
    await gov();
    await fireEvent.press(await screen.findByTestId('gov.apply.g1'));
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
    expect(await screen.findByText("This link can't be opened.")).toBeOnTheScreen();
  });

  it('search by authority or name, lower-case; "No listings match your search."', async () => {
    installJobsBackend({ gov: [aiims, upsc] });
    await gov();
    await screen.findByTestId('gov.card.g1');
    await fireEvent.changeText(screen.getByTestId('gov.search'), 'aIiMs');
    expect(screen.queryByTestId('gov.card.g2')).not.toBeOnTheScreen();
    expect(screen.getByTestId('gov.footer')).toHaveTextContent(
      'Showing 1 of 2 government listings Managed by ApronHanger',
    );
    await fireEvent.changeText(screen.getByTestId('gov.search'), 'medical');
    expect(screen.getByTestId('gov.card.g2')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('gov.search'), 'zzz');
    // D32: the yellow box became an EmptyState (no results is a neutral outcome, not a warning).
    expect(await screen.findByText('No listings match your search.')).toBeOnTheScreen();
    expect(screen.getByTestId('gov.nomatch')).toBeOnTheScreen();
    expect(screen.getByTestId('gov.nomatch.icon')).toBeOnTheScreen();
  });

  it('says it is not a government app and points at the official sources (store rule, playbook 3.7)', async () => {
    installJobsBackend({ gov: [aiims] });
    await gov();
    await screen.findByTestId('gov.card.g1');
    const text = screen.getByTestId('gov.disclaimer.text');
    // Collapsed, the key sentence is drawn in full; a screen reader always gets the whole notice.
    expect(text).toHaveTextContent(/not a government app/i);
    expect(text).toHaveTextContent(/not affiliated with any government body/i);
    expect(text.props.accessibilityLabel).toMatch(/always apply through the official website of the authority/);
    await fireEvent.press(screen.getByTestId('gov.disclaimer.toggle'));
    expect(screen.getByTestId('gov.disclaimer.text')).toHaveTextContent(/official/i);
  });

  // Round 3 review (s90): two capped lines cut the notice mid-word ("governmen…") before "More".
  it('collapsed, the disclaimer shows the whole first sentence (no mid-word cut); More shows the rest', async () => {
    installJobsBackend({ gov: [aiims] });
    await gov();
    await screen.findByTestId('gov.card.g1');
    const text = screen.getByTestId('gov.disclaimer.text');
    expect(text).toHaveTextContent(
      'ApronHanger is not a government app and is not affiliated with any government body.',
    );
    expect(text).not.toHaveTextContent(/public notifications/);
    expect(text.props.numberOfLines).toBeUndefined();
    // D33 secondary ramp (was 13 under D32).
    expect(StyleSheet.flatten(text.props.style)).toMatchObject({ fontSize: fontSizes.sm.fontSize });
    expect(screen.getByTestId('gov.disclaimer.icon')).toBeOnTheScreen();
    expect(screen.getByTestId('gov.disclaimer.toggle')).toHaveTextContent('More');
    await fireEvent.press(screen.getByTestId('gov.disclaimer.toggle'));
    expect(screen.getByTestId('gov.disclaimer.text')).toHaveTextContent(
      /Listings are collected from public notifications; always apply through the official website/,
    );
    expect(screen.getByTestId('gov.disclaimer.toggle')).toHaveTextContent('Less');
    expect(StyleSheet.flatten(screen.getByTestId('gov.disclaimer').props.style)).toMatchObject({
      backgroundColor: colors.skySoft,
    });
  });

  it('search placeholder is the website text', async () => {
    installJobsBackend({ gov: [aiims] });
    await gov();
    expect(screen.getByTestId('gov.search').props.placeholder).toBe('Search by authority or exam name…');
  });

  it('empty: "No government jobs yet"', async () => {
    installJobsBackend({ gov: [] });
    await gov();
    expect(await screen.findByText('No government jobs yet')).toBeOnTheScreen();
    expect(screen.getByText('Check back soon for new listings.')).toBeOnTheScreen();
    // D32 R2 (issue 18): its own icon instead of the generic tray (jest-expo renders the iOS name).
    expect(screen.getByTestId('gov.empty.icon')).toHaveProp('name', 'building.columns');
    expect(screen.queryByTestId('gov.stats')).not.toBeOnTheScreen();
  });

  it('loading: skeleton rows, no "Loading…" text (D32)', async () => {
    installJobsBackend({ gov: [aiims] });
    server.use(
      http.get(`${API}/api/gov-jobs`, async () => {
        await delay(200);
        return HttpResponse.json([aiims]);
      }),
    );
    await gov();
    expect(screen.getByTestId('gov.loading')).toBeOnTheScreen();
    // D32: the website's spinner text is redundant with a skeleton that has the row's shape; three rows shimmer instead.
    expect(screen.queryByText('Loading government jobs…')).toBeNull();
    expect(screen.getByTestId('gov.loading.2')).toBeOnTheScreen();
    expect(await screen.findByTestId('gov.card.g1')).toBeOnTheScreen();
  });

  it('error: Try Again, not "No government jobs yet"', async () => {
    installJobsBackend({ gov: [aiims] });
    let fail = true;
    server.use(
      http.get(`${API}/api/gov-jobs`, () =>
        fail ? HttpResponse.json({ error: 'x' }, { status: 500 }) : HttpResponse.json([aiims]),
      ),
    );
    await gov();
    expect(await screen.findByTestId('gov.error')).toBeOnTheScreen();
    expect(screen.queryByText('No government jobs yet')).not.toBeOnTheScreen();
    fail = false;
    await fireEvent.press(screen.getByTestId('gov.error.retry'));
    expect(await screen.findByTestId('gov.card.g1')).toBeOnTheScreen();
  });

  it('offline before loading: offline message', async () => {
    installJobsBackend({ gov: [aiims] });
    jest
      .mocked(Network.getNetworkStateAsync)
      .mockResolvedValue({ isConnected: false, isInternetReachable: false } as never);
    await gov();
    expect(await screen.findByTestId('gov.offline')).toBeOnTheScreen();
    await act(async () => onlineManager.setOnline(true));
    await fireEvent.press(screen.getByTestId('gov.offline.retry'));
    expect(await screen.findByTestId('gov.card.g1')).toBeOnTheScreen();
  });

  it('a deep link still has Home underneath to go back to (native header, D32)', async () => {
    installJobsBackend({ gov: [aiims] });
    const app = await gov();
    expect(screen.queryByRole('button', { name: /back to opportunities/i })).toBeNull();
    await act(async () => router.back());
    await waitFor(() => expect(app.getPathname()).toBe('/'));
  });

  it('signed out: goes to login', async () => {
    await renderRouter(appRoutes, { initialUrl: '/gov-jobs' });
    expect(await screen.findByTestId('login.screen')).toBeOnTheScreen();
  });
});

describe('International jobs', () => {
  const intl = () => startSignedIn('/intl-jobs', 'intl.screen');

  it('subtitle, stats strip, country chips and a row per listing', async () => {
    installJobsBackend({ intl: [uk, uae, expiredIntl] });
    await intl();
    expect(
      await screen.findByText('Verified international listings — salary disclosed, visa status included.'),
    ).toBeOnTheScreen();
    // D32: the native stack header carries "International healthcare jobs"; the dark in-content hero and its title are gone.
    expect(screen.queryByRole('header', { name: '🌍 International Healthcare Jobs' })).toBeNull();
    await screen.findByTestId('intl.card.i1');
    const stats = within(screen.getByTestId('intl.stats'));
    expect(stats.getByTestId('intl.stat.total')).toHaveTextContent('3');
    expect(stats.getByText('Countries')).toBeOnTheScreen();
    expect(stats.getByTestId('intl.stat.countries')).toHaveTextContent('3');
    expect(stats.getByText('With Sponsorship')).toBeOnTheScreen();
    expect(stats.getByTestId('intl.stat.sponsorship')).toHaveTextContent('2'); // i1 and i3
    expect(screen.getByTestId('intl.footer')).toHaveTextContent(
      'Showing 3 of 3 international listings Managed by ApronHanger',
    );
    for (const c of ['All', 'Ireland', 'UAE', 'United Kingdom']) {
      expect(screen.getByTestId(`intl.country.${c}`)).toBeOnTheScreen();
    }
    expect(screen.getByText('🌍 All')).toBeOnTheScreen();
    expect(within(screen.getByTestId('intl.country.UAE')).getByText('🇦🇪 UAE')).toBeOnTheScreen();
  });

  it('D33: the website hero band (indigo gradient) holds the subtitle and the stats; rows are separate cards', async () => {
    installJobsBackend({ intl: [uk, uae] });
    await intl();
    await screen.findByTestId('intl.card.i1');
    const hero = screen.getByTestId('intl.hero');
    expect(hero).toHaveProp(
      'colors',
      gradients.intl.colors.map((c) => processColor(c)),
    );
    expect(within(hero).getByTestId('intl.stats')).toBeOnTheScreen();
    expect(StyleSheet.flatten(screen.getByTestId('intl.card.i1').props.style)).toMatchObject({
      borderRadius: radius.card,
      boxShadow: shadows.card,
      marginBottom: 12,
    });
  });

  it('a row shows every website column value', async () => {
    installJobsBackend({ intl: [uae] });
    await intl();
    const card = within(await screen.findByTestId('intl.card.i2'));
    // D32: the 9 labelled key/value rows ("Specialty", "City", "Pay Scale"...) became a 5-line row, so the column
    // labels are gone and some values share one line ("Retail · Dubai · 🇦🇪 UAE"): assert the values, not the labels.
    for (const text of [
      'Pharmacist',
      'Retail',
      'Dubai',
      '🇦🇪 UAE',
      'AED 8k',
      '2+ yrs',
      'B.Pharm',
      'DHA',
      'Employer',
      '2d left',
    ]) {
      expect(card.getByText(text, { exact: false })).toBeOnTheScreen();
    }
    expect(card.getByText('Pharmacist')).toBeOnTheScreen();
    expect(card.getByTestId('intl.payscale.i2')).toHaveTextContent('AED 8k');
    expect(card.getByTestId('intl.visa.i2')).toHaveTextContent('Employer');
    expect(card.getByText('2d left')).toBeOnTheScreen();
    expect(card.queryByText('Pay Scale')).toBeNull();
    // Client review 2026-12-12: the website "Apply" pill again (D32 had an icon); the spoken label is unchanged.
    expect(card.getByRole('button', { name: 'Apply, Pharmacist' })).toBeOnTheScreen();
  });

  it('a row drops empty experience, qualification and license parts instead of showing dashes', async () => {
    installJobsBackend({ intl: [{ ...uk, experience: '', qualification: null, license: 'NMC' }] });
    await intl();
    const card = within(await screen.findByTestId('intl.card.i1'));
    expect(card.getByText('NMC')).toBeOnTheScreen();
    expect(card.queryByText(/—/)).toBeNull();
  });

  it('no deadline shows "Open" (website foreign-jobs.tsx), not the gov "No deadline"', async () => {
    installJobsBackend({ intl: [{ ...uk, lastDate: null }] });
    await intl();
    const card = within(await screen.findByTestId('intl.card.i1'));
    expect(card.getByTestId('intl.deadline.i1')).toHaveTextContent('Open');
    expect(card.queryByText('No deadline')).toBeNull();
  });

  it('an empty visa value draws no pill', async () => {
    installJobsBackend({ intl: [{ ...uk, visaSponsorship: '' }] });
    await intl();
    await screen.findByTestId('intl.card.i1');
    expect(screen.queryByTestId('intl.visa.i1')).toBeNull();
  });

  it('a missing pay scale shows a dash', async () => {
    installJobsBackend({ intl: [{ ...uk, payscale: '' }] });
    await intl();
    expect(
      within(await screen.findByTestId('intl.card.i1')).getByTestId('intl.payscale.i1'),
    ).toHaveTextContent('—');
  });

  it('the visa pill uses the semantic tones: sponsorship green, not sponsored grey, unknown amber', async () => {
    installJobsBackend({
      intl: [uk, { ...uae, visaSponsorship: 'Not Sponsored' }, { ...expiredIntl, visaSponsorship: 'TBD' }],
    });
    await intl();
    // D32: the website's raw Tailwind visa colours (#dcfce7 etc.) were replaced by the app's own tint pairs.
    expect(await screen.findByTestId('intl.visa.i1')).toHaveStyle({ backgroundColor: colors.successSoft });
    expect(screen.getByTestId('intl.visa.i2')).toHaveStyle({ backgroundColor: colors.muted });
    expect(screen.getByTestId('intl.visa.i3')).toHaveStyle({ backgroundColor: colors.amberSoft });
  });

  it('country chip filters; "All" shows everything again', async () => {
    installJobsBackend({ intl: [uk, uae, expiredIntl] });
    await intl();
    await screen.findByTestId('intl.card.i1');
    await fireEvent.press(screen.getByTestId('intl.country.UAE'));
    expect(screen.queryByTestId('intl.card.i1')).not.toBeOnTheScreen();
    expect(screen.getByTestId('intl.card.i2')).toBeOnTheScreen();
    expect(screen.getByTestId('intl.footer')).toHaveTextContent(
      'Showing 1 of 3 international listings Managed by ApronHanger',
    );
    await fireEvent.press(screen.getByTestId('intl.country.All'));
    expect(screen.getByTestId('intl.card.i1')).toBeOnTheScreen();
  });

  it('search by role, specialty, city, country, qualification or licence', async () => {
    installJobsBackend({ intl: [uk, uae] });
    await intl();
    await screen.findByTestId('intl.card.i1');
    expect(screen.getByTestId('intl.search').props.placeholder).toBe('Search by role, specialty, city…');
    await fireEvent.changeText(screen.getByTestId('intl.search'), 'dha');
    expect(screen.queryByTestId('intl.card.i1')).not.toBeOnTheScreen();
    expect(screen.getByTestId('intl.card.i2')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('intl.search'), 'zzz');
    // D32: the yellow box became an EmptyState with the same two sentences as title and message.
    expect(await screen.findByText('No listings match your search.')).toBeOnTheScreen();
    expect(screen.getByText('Try a different keyword or country.')).toBeOnTheScreen();
    expect(screen.getByTestId('intl.nomatch')).toBeOnTheScreen();
  });

  // Client review 2026-12-12: the website "Apply ↗" pill (indigo gradient, grey when expired), not a bare icon.
  it('each row has the website "Apply" pill (indigo; grey when expired), the search card and the footer', async () => {
    installJobsBackend({ intl: [uae, expiredIntl] });
    await intl();
    const live = await screen.findByTestId('intl.apply.i2');
    expect(live).toHaveTextContent('Apply');
    expect(screen.getByTestId('intl.apply.i2.fill')).toHaveProp(
      'colors',
      gradients.intlApply.colors.map((c) => processColor(c)),
    );
    expect(screen.queryByTestId('intl.apply.i3.fill')).toBeNull();
    expect(StyleSheet.flatten(screen.getByTestId('intl.search.field').props.style).backgroundColor).toBe('transparent');
    expect(screen.getByTestId('intl.search.card')).toBeOnTheScreen();
    expect(screen.getByTestId('intl.appFooter')).toBeOnTheScreen();
  });

  it('"Apply" opens the link in the in-app browser; expired ones are disabled', async () => {
    installJobsBackend({ intl: [uae, expiredIntl] });
    await intl();
    await fireEvent.press(await screen.findByTestId('intl.apply.i2'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://uae.example/apply');
    expect(screen.getByTestId('intl.apply.i3')).toBeDisabled();
    expect(
      within(screen.getByTestId('intl.card.i3')).getByText(`Expired · ${formatDate(expiredIntl.lastDate)}`),
    ).toBeOnTheScreen();
  });

  it('empty: "No international jobs yet"', async () => {
    installJobsBackend({ intl: [] });
    await intl();
    expect(await screen.findByText('No international jobs yet')).toBeOnTheScreen();
    expect(
      screen.getByText('International listings are posted by our team. Check back soon.'),
    ).toBeOnTheScreen();
    // D32 R2 (issue 18): its own icon instead of the generic tray.
    expect(screen.getByTestId('intl.empty.icon')).toHaveProp('name', 'globe');
  });

  it('loading, error and offline', async () => {
    installJobsBackend({ intl: [uk] });
    server.use(
      http.get(`${API}/api/intl-jobs`, async () => {
        await delay(200);
        return HttpResponse.json([uk]);
      }),
    );
    await intl();
    expect(screen.getByTestId('intl.loading')).toBeOnTheScreen();
    // D32: no "Loading…" text; three row-shaped skeletons shimmer instead.
    expect(screen.queryByText('Loading international jobs…')).toBeNull();
    expect(screen.getByTestId('intl.loading.2')).toBeOnTheScreen();
    expect(await screen.findByTestId('intl.card.i1')).toBeOnTheScreen();
  });

  it('error: Try Again', async () => {
    installJobsBackend({ intl: [uk] });
    let fail = true;
    server.use(
      http.get(`${API}/api/intl-jobs`, () =>
        fail ? HttpResponse.json({ error: 'x' }, { status: 500 }) : HttpResponse.json([uk]),
      ),
    );
    await intl();
    expect(await screen.findByTestId('intl.error')).toBeOnTheScreen();
    fail = false;
    await fireEvent.press(screen.getByTestId('intl.error.retry'));
    expect(await screen.findByTestId('intl.card.i1')).toBeOnTheScreen();
  });

  it('offline before loading: offline message', async () => {
    installJobsBackend({ intl: [uk] });
    jest
      .mocked(Network.getNetworkStateAsync)
      .mockResolvedValue({ isConnected: false, isInternetReachable: false } as never);
    await intl();
    expect(await screen.findByTestId('intl.offline')).toBeOnTheScreen();
  });

  it('signed out: goes to login', async () => {
    await renderRouter(appRoutes, { initialUrl: '/intl-jobs' });
    expect(await screen.findByTestId('login.screen')).toBeOnTheScreen();
  });
});
