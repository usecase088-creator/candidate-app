// Review 2026-12-20 (bug #2): on Expo web, Skia needs CanvasKit loaded first (LoadSkiaWeb), which the app does not
// do, so creating the shader at import crashed Home on web (Playwright checks). The web build draws no GPU layer: the
// navy base gradient under it (HeroAurora) is the web banner. This file must not import Skia at all.
import { render, screen } from '@testing-library/react-native';
import { readFileSync } from 'fs';
import { join } from 'path';
import { makeMutable } from 'react-native-reanimated';

import { HeroCanvas } from '../HeroCanvas.web';

describe('HeroCanvas on web', () => {
  it('renders nothing and does not import Skia', async () => {
    const v = makeMutable(0);
    await render(
      <HeroCanvas
        testID="home.hero.canvas"
        width={360}
        height={360}
        running
        tiltX={v}
        tiltY={v}
        touchX={v}
        touchY={v}
        touchAmt={v}
      />,
    );
    expect(screen.queryByTestId('home.hero.canvas', { includeHiddenElements: true })).toBeNull();
    const source = readFileSync(join(__dirname, '..', 'HeroCanvas.web.tsx'), 'utf8');
    expect(source).not.toMatch(/react-native-skia/);
  });
});
