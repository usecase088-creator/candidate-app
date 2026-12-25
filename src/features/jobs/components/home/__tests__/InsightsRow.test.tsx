// Client-eye review 2026-12-25: the loading skeletons were 84 pt and the real tiles taller, so the row jumped when
// the numbers arrived. One constant sets both.
import { onlineManager } from '@tanstack/react-query';
import { delay, http, HttpResponse } from 'msw';
import { StyleSheet } from 'react-native';

import { insights } from '@/test/fixtures/jobs';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { act, renderWithProviders, screen, waitFor } from '@/test/render';
import { fontSizes, spacing } from '@/theme/tokens';

import { INSIGHTS_KEY } from '../../../insightsApi';
import { INSIGHTS_TILE_HEIGHT, InsightsRow } from '../InsightsRow';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

describe('InsightsRow: no jump between the skeleton and the tiles', () => {
  it('the tile height covers its rows: padding, icon row, the big number and one caption line', () => {
    expect(INSIGHTS_TILE_HEIGHT).toBe(
      2 * spacing['3'] + 24 + spacing['1'] + fontSizes['2xl'].lineHeight + spacing['1'] + fontSizes.xs.lineHeight,
    );
    expect(INSIGHTS_TILE_HEIGHT).toBeGreaterThanOrEqual(96);
  });

  it('the skeletons and the real tiles share that height', async () => {
    server.use(
      http.get(`${API}/api/candidates/me/insights`, async () => {
        await delay(150);
        return HttpResponse.json(insights);
      }),
    );
    await renderWithProviders(<InsightsRow signedIn />);
    const a = screen.getByTestId('home.insights.loading.a', { includeHiddenElements: true });
    expect(flat(a.props.style).height).toBe(INSIGHTS_TILE_HEIGHT);
    // Two halves side by side like the tiles (at width 100% the first one pushed the second off the screen).
    for (const id of ['a', 'b']) {
      const half = screen.getByTestId(`home.insights.loading.half.${id}`, { includeHiddenElements: true });
      expect(flat(half.props.style).flex).toBe(1);
    }
    await waitFor(() => expect(screen.getByTestId('home.insights')).toBeOnTheScreen());
    expect(flat(screen.getByTestId('home.insights.views').props.style).minHeight).toBe(INSIGHTS_TILE_HEIGHT);
    expect(flat(screen.getByTestId('home.insights.applies').props.style).minHeight).toBe(INSIGHTS_TILE_HEIGHT);
  });
});

describe('InsightsRow: bad signal', () => {
  it('a refresh that fails keeps the numbers already on screen', async () => {
    let down = false;
    server.use(
      http.get(`${API}/api/candidates/me/insights`, () =>
        down ? HttpResponse.json({ error: 'Not found' }, { status: 404 }) : HttpResponse.json(insights),
      ),
    );
    const { queryClient } = await renderWithProviders(<InsightsRow signedIn />);
    await screen.findByTestId('home.insights');
    down = true;
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: INSIGHTS_KEY });
      // React Query tells the screen on the next tick.
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(queryClient.getQueryState(INSIGHTS_KEY)?.status).toBe('error');
    expect(screen.getByTestId('home.insights')).toBeOnTheScreen();
  });

  it('started offline: no skeleton that never ends, just no row', async () => {
    onlineManager.setOnline(false);
    try {
      const r = await renderWithProviders(<InsightsRow signedIn />);
      expect(screen.queryByTestId('home.insights.loading')).toBeNull();
      await r.unmount();
      r.queryClient.clear();
    } finally {
      onlineManager.setOnline(true);
    }
  });
});
