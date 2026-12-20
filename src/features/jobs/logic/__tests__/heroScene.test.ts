// Raj 2026-12-20 ("more crazy animations" for the Home banner): the hero draws a heartbeat (ECG) line across the
// banner. The geometry is pure so it can be checked here; the Skia canvas only draws it.
import {
  AURORA_SKSL,
  BEATS,
  BEAT_PERIOD_S,
  ecgPoints,
  ecgSvgPath,
  headPoint,
  recentBeats,
  RR_S,
  traceTable,
} from '../heroScene';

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

// Raj 2026-12-21 ("make the banner crazier, client should like it"), reviewed the same day: the shader gets the last
// two beats (position + age) so a shockwave keeps going after the next beat, the head point for the grid glow, a tap
// ripple and a power-on reveal. The 8 s light sweep was dropped (reviewer: generic, and it stacked with the flash).
describe('AURORA_SKSL: heartbeat shockwave, tap ripple, power-on', () => {
  it('declares the uniforms HeroCanvas feeds it', () => {
    for (const u of [
      'uniform float u_scale;',
      'uniform float3 u_beat0;',
      'uniform float3 u_beat1;',
      'uniform float2 u_headPt;',
      'uniform float2 u_ripple;',
      'uniform float u_rippleAge;',
      'uniform float u_boot;',
    ]) {
      expect(AURORA_SKSL).toContain(u);
    }
    expect(AURORA_SKSL).not.toContain('u_head;');
  });

  it('caps the brightness so white text keeps its contrast however many effects stack', () => {
    expect(AURORA_SKSL).toMatch(/float lum = dot\(col, float3\(0\.2126, 0\.7152, 0\.0722\)\)/);
  });

  it('wraps the rising crosses so a long session does not lose float precision', () => {
    expect(AURORA_SKSL).toContain('mod(');
  });
});

// Review round (Raj 2026-12-21 "pass the banner with another reviewer, make it more crazy"): the bright segment moves
// by PATH LENGTH (Skia trim), not by x. The spikes make the path longer, so a shockwave timed by x fired early or late.
// traceTable maps length fraction to the real point so the beat, the grid glow and the line all line up.
describe('traceTable / headPoint', () => {
  const width = 360;
  const baseline = 40;
  const amp = 30;
  const table = traceTable(width, baseline, amp);

  it('length fractions run 0..1, increasing, one per ECG point', () => {
    expect(table.fracs[0]).toBe(0);
    expect(table.fracs[table.fracs.length - 1]).toBeCloseTo(1, 10);
    expect(table.fracs).toHaveLength(ecgPoints(width, baseline, amp).length);
    for (let i = 1; i < table.fracs.length; i++) expect(table.fracs[i]!).toBeGreaterThan(table.fracs[i - 1]!);
  });

  it('lists the R spikes at their real length fraction, which is NOT the x fraction', () => {
    expect(table.spikes).toHaveLength(BEATS);
    expect(table.spikes.map((s) => s.x)).toEqual([0, 1, 2].map((k) => ((k + 0.5) / BEATS) * width));
    for (const s of table.spikes) expect(s.y).toBe(baseline - amp);
    // The first spike comes after the P wave and the Q dip, so it sits further along the path than along x.
    expect(table.spikes[0]!.frac).not.toBeCloseTo(0.5 / BEATS, 2);
  });

  it('headPoint follows the line: on a spike at its fraction, at the ends outside 0..1', () => {
    const s = table.spikes[1]!;
    const p = headPoint(table, s.frac);
    expect(p.x).toBeCloseTo(s.x, 6);
    expect(p.y).toBeCloseTo(s.y, 6);
    expect(headPoint(table, -0.2)).toEqual({ x: 0, y: baseline });
    expect(headPoint(table, 1.3)).toEqual({ x: width, y: baseline });
  });

});

// Reviewer 2026-12-21: three quick beats then a 2 s gap reads as dropped beats to nurses and doctors. The head now
// loops the trace with no gap, so the beats are evenly spaced: a steady 75 bpm.
describe('steady rhythm: recentBeats', () => {
  const table = traceTable(360, 40, 30);

  it('one loop of the trace is BEATS beats at a steady R-R interval (75 bpm)', () => {
    expect(RR_S).toBeCloseTo(0.8, 6);
    expect(BEAT_PERIOD_S).toBeCloseTo(BEATS * RR_S, 6);
    const gaps = table.spikes.slice(1).map((s, i) => s.frac - table.spikes[i]!.frac);
    for (const g of gaps) expect(g).toBeCloseTo(1 / BEATS, 6);
  });

  it('gives the latest and the previous beat, so a ring keeps going after the next beat fires', () => {
    const [b0, b1] = recentBeats(table, table.spikes[1]!.frac + 0.05, BEAT_PERIOD_S);
    expect(b0.x).toBe(table.spikes[1]!.x);
    expect(b0.age).toBeCloseTo(0.05 * BEAT_PERIOD_S, 6);
    expect(b1.x).toBe(table.spikes[0]!.x);
    expect(b1.age).toBeCloseTo(b0.age + RR_S, 6);
  });

  it('carries across the loop: before the first spike, the last spike of the previous loop is the latest beat', () => {
    const [b0, b1] = recentBeats(table, 0.01, BEAT_PERIOD_S);
    const last = table.spikes[BEATS - 1]!;
    expect(b0.x).toBe(last.x);
    expect(b0.age).toBeCloseTo((0.01 + 1 - last.frac) * BEAT_PERIOD_S, 6);
    expect(b1.x).toBe(table.spikes[BEATS - 2]!.x);
  });
});
