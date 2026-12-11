// The Home rail on its own (D32 round 2): width for one card, the seal next to the hospital, the tag as a pill,
// the match as a ring. The ordering and the prompt are covered through the Home screen in HomeScreen.test.
import { Dimensions, StyleSheet } from 'react-native';

import { makeJob } from '@/test/msw/jobs';
import { renderWithProviders, screen, within } from '@/test/render';
import { colors, radius, shadows } from '@/theme/tokens';

import type { MatchedJob } from '../../logic/match';
import { RecommendedRail } from '../RecommendedRail';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
const matched = (id: string, over: Partial<MatchedJob> = {}): MatchedJob => ({
  ...makeJob({ id, role: `Role ${id}`, hospital: `Hospital ${id}`, hospitalVerified: true }),
  matchPercent: 82,
  ...over,
});
const show = (jobs: MatchedJob[]) =>
  renderWithProviders(<RecommendedRail jobs={jobs} showPrompt={false} onOpen={jest.fn()} />);

describe('RecommendedRail', () => {
  // D33: the rail sits in the website's rounded panel (16-pt margins outside, 16-pt padding inside), so one card is
  // the window minus 64 (was minus 32 when the cards bled to the screen edges).
  it('one job: the card takes the full panel width (no empty third of the row)', async () => {
    await show([matched('a')]);
    const width = Dimensions.get('window').width;
    expect(flat(screen.getByTestId('recommended.job.a').props.style).width).toBe(width - 64);
  });

  it('D33 website look: a rounded tinted panel; each job a white card with the faint edge and the card shadow', async () => {
    await show([matched('a'), matched('b')]);
    expect(flat(screen.getByTestId('recommended.rail').props.style)).toMatchObject({
      borderRadius: radius.lg,
      marginHorizontal: 16,
    });
    expect(screen.getByTestId('recommended.rail.wash')).toBeOnTheScreen();
    expect(flat(screen.getByTestId('recommended.job.a').props.style)).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderColor: colors.cardEdge,
      boxShadow: shadows.card,
    });
  });

  it('several jobs: fixed-width cards that scroll', async () => {
    await show([matched('a'), matched('b')]);
    expect(flat(screen.getByTestId('recommended.job.a').props.style).width).toBe(240);
    expect(flat(screen.getByTestId('recommended.job.b').props.style).width).toBe(240);
  });

  it('the verified pill sits right after the hospital name, not at the far edge', async () => {
    await show([matched('a')]);
    const card = within(screen.getByTestId('recommended.job.a'));
    expect(card.getByTestId('recommended.verified.a')).toBeOnTheScreen();
    const name = flat(card.getByText('Hospital a').props.style);
    expect(name.flex).toBeUndefined();
    // Round 2 (x03): flexShrink in the wrapping row squeezed a long name to "H.." at large text. The name keeps its
    // own width up to the full line (and wraps there); the pill moves to the next line instead.
    expect(name.flexShrink).toBeUndefined();
    expect(name.maxWidth).toBe('100%');
  });

  // Round 2 review (s02): the card shadow (0 10px 28px -10px, so 28 pt below the card) was cut by the scroll view's
  // bottom edge, leaving a hard seam inside the panel.
  it('the row leaves room below the cards for the whole card shadow, so the panel shows no seam', async () => {
    await show([matched('a'), matched('b')]);
    const row = flat(screen.getByTestId('recommended.row').props.contentContainerStyle);
    expect(row.paddingBottom).toBeGreaterThanOrEqual(28);
    expect(flat(screen.getByTestId('recommended.rail').props.style).paddingBottom).toBe(0);
  });

  it('the pin sits on the first line of a meta line that wraps', async () => {
    await show([matched('a')]);
    const meta = flat(screen.getByTestId('recommended.meta.a').props.style);
    expect(meta.alignItems).toBe('flex-start');
    expect(flat(screen.getByTestId('recommended.pin.a').props.style).marginTop).toBeGreaterThan(0);
  });

  it('R3 a11y P2-13: the card speaks the city and the salary too, and that line may wrap', async () => {
    await show([matched('a', { city: 'Pune', salaryMin: 6, salaryMax: 12 })]);
    const card = screen.getByTestId('recommended.job.a');
    expect(card.props.accessibilityLabel).toMatch(/^Role a at Hospital a, Pune, .*LPA, 82% match$/);
    expect(within(card).getByText(/^Pune · /)).toHaveProp('numberOfLines', 2);
  });

  // Client review 2026-12-12 (s01): the hospital was cut to "Hosp…", the seal differed from the list cards and the
  // meta had no pin. Website RecommendedRail.tsx: break-words name, the same VerifiedBadge, a MapPin before the city.
  it('the hospital name wraps, the verified mark is the list cards\' "Verified" pill, and the meta has a pin', async () => {
    await show([matched('a', { hospital: 'Seed City Multispeciality Hospital and Research Centre' })]);
    const card = within(screen.getByTestId('recommended.job.a'));
    expect(card.getByText('Seed City Multispeciality Hospital and Research Centre')).toHaveProp('numberOfLines', 2);
    expect(card.getByTestId('recommended.verified.a')).toHaveTextContent('Verified');
    expect(card.getByTestId('recommended.pin.a')).toBeOnTheScreen();
  });

  it('no seal for a hospital that is not verified', async () => {
    await show([matched('a', { hospitalVerified: false })]);
    expect(screen.queryByTestId('recommended.verified.a')).not.toBeOnTheScreen();
  });

  it('"Matched to your profile" is a small brand pill, not brand-coloured plain text', async () => {
    await show([matched('a')]);
    const tag = screen.getByTestId('recommended.tag');
    expect(tag).toHaveTextContent('Matched to your profile');
    expect(flat(tag.props.style).backgroundColor).toBe(colors.brandSoft);
  });

  it('the match is a 36-pt ring that says "82% match"', async () => {
    await show([matched('a')]);
    const ring = screen.getByTestId('recommended.match.a');
    expect(ring.props.accessibilityLabel).toBe('82% match');
    expect(flat(ring.props.style).width).toBe(36);
    expect(within(ring).getByText('82%')).toBeOnTheScreen();
  });
});
