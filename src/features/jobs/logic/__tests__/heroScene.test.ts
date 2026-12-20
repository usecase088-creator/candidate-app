// Raj 2026-12-20 ("more crazy animations" for the Home banner): the hero draws a heartbeat (ECG) line across the
// banner. The geometry is pure so it can be checked here; the Skia canvas only draws it.
import { AURORA_SKSL, BEATS, ecgPoints, ecgSvgPath } from '../heroScene';

describe('ecgPoints', () => {
  const width = 360;
  const baseline = 40;
  const amp = 30;
  const pts = ecgPoints(width, baseline, amp);

  it('runs from the left edge to the right edge, left to right, on the baseline at both ends', () => {
    expect(pts[0]).toEqual({ x: 0, y: baseline });
    expect(pts[pts.length - 1]).toEqual({ x: width, y: baseline });
    for (let i = 1; i < pts.length; i++) expect(pts[i]!.x).toBeGreaterThanOrEqual(pts[i - 1]!.x);
  });

  it('has one tall spike (the R wave) per beat, reaching the full amplitude above the baseline', () => {
    const peaks = pts.filter((p) => p.y <= baseline - amp + 0.001);
    expect(peaks).toHaveLength(BEATS);
  });

  it('stays inside baseline ± amplitude', () => {
    for (const p of pts) {
      expect(p.y).toBeGreaterThanOrEqual(baseline - amp - 0.001);
      expect(p.y).toBeLessThanOrEqual(baseline + amp + 0.001);
    }
  });

  it('scales with the width (320 pt and tablets)', () => {
    const narrow = ecgPoints(320, baseline, amp);
    expect(narrow[narrow.length - 1]!.x).toBe(320);
    expect(narrow).toHaveLength(pts.length);
  });
});

describe('ecgSvgPath', () => {
  it('is an SVG path string that starts with a move and continues with lines', () => {
    const d = ecgSvgPath(100, 10, 5);
    expect(d.startsWith('M0 10')).toBe(true);
    expect(d).toMatch(/ L/);
    expect(d).not.toMatch(/NaN/);
  });
});

// Raj 2026-12-21 ("make the banner crazier, client should like it"): a shockwave ring bursts from each R spike as the
// bright segment passes it, a ring ripples from a tap, and a soft light sweep crosses the banner.
describe('AURORA_SKSL: heartbeat shockwave, tap ripple, light sweep', () => {
  it('declares the uniforms HeroCanvas feeds it', () => {
    for (const u of [
      'uniform float u_head;',
      'uniform float u_ecgY;',
      'uniform float u_ecgAmp;',
      'uniform float u_headSeconds;',
      'uniform float2 u_ripple;',
      'uniform float u_rippleAge;',
    ]) {
      expect(AURORA_SKSL).toContain(u);
    }
  });

  it('the shader puts each R spike at the middle of its beat, where the line really peaks', () => {
    const width = 360;
    const peaks = ecgPoints(width, 40, 30).filter((p) => p.y <= 10.001);
    expect(peaks.map((p) => p.x)).toEqual([0, 1, 2].map((k) => ((k + 0.5) / BEATS) * width));
    expect(AURORA_SKSL).toContain(`float(${BEATS})`);
  });
});
