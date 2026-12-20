// The Home hero scene (Raj 2026-12-20: "more crazy animations"). Pure parts only: the heartbeat (ECG) geometry and
// the GPU shader source. HeroCanvas draws them with React Native Skia.

/** Heartbeats across the banner. */
export const BEATS = 3;

/**
 * One beat in its own 0..1 space: x along the beat, y as a share of the amplitude (negative is up).
 * Flat, P wave, flat, Q dip, tall R spike, S dip, flat, T wave, flat — a textbook PQRST shape.
 */
const BEAT: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.3, 0],
  [0.34, -0.12],
  [0.38, 0],
  [0.44, 0],
  [0.47, 0.18],
  [0.5, -1],
  [0.53, 0.35],
  [0.56, 0],
  [0.66, 0],
  [0.72, -0.22],
  [0.78, 0],
  [1, 0],
];

export type Point = { x: number; y: number };

/** The ECG line across `width`, `BEATS` beats, centred on `baseline`, spikes reaching `amp` above it. */
export function ecgPoints(width: number, baseline: number, amp: number): Point[] {
  const beatWidth = width / BEATS;
  const points: Point[] = [];
  for (let b = 0; b < BEATS; b++) {
    // Each beat after the first skips its x=0 point: it is the previous beat's x=1 point.
    for (let i = b === 0 ? 0 : 1; i < BEAT.length; i++) {
      const [bx, by] = BEAT[i]!;
      const x = b === BEATS - 1 && i === BEAT.length - 1 ? width : (b + bx) * beatWidth;
      points.push({ x, y: baseline + by * amp });
    }
  }
  return points;
}

/** The ECG line as an SVG path string (Skia.Path.MakeFromSVGString). */
export function ecgSvgPath(width: number, baseline: number, amp: number): string {
  return ecgPoints(width, baseline, amp)
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${round(p.x)} ${round(p.y)}`)
    .join(' ');
}

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * The ECG line measured by length. Skia trims the bright segment by path LENGTH, so anything timed to it (the beat
 * shockwave, the grid glow under the head) has to use length fractions, not x fractions: the spikes make the path longer.
 */
export type TraceTable = {
  /** Length fraction (0..1) at each ECG point. */
  fracs: number[];
  xs: number[];
  ys: number[];
  /** The R spikes, in order. */
  spikes: { frac: number; x: number; y: number }[];
};

export function traceTable(width: number, baseline: number, amp: number): TraceTable {
  const pts = ecgPoints(width, baseline, amp);
  const lens = [0];
  for (let i = 1; i < pts.length; i++) {
    lens.push(lens[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y));
  }
  const total = lens[lens.length - 1]!;
  const fracs = lens.map((l) => l / total);
  const top = baseline - amp;
  const spikes = pts.flatMap((p, i) => (Math.abs(p.y - top) < 1e-6 ? [{ frac: fracs[i]!, x: p.x, y: p.y }] : []));
  return { fracs, xs: pts.map((p) => p.x), ys: pts.map((p) => p.y), spikes };
}

/** Where on the line the bright head is at length fraction `f` (clamped to the ends). Runs on the UI thread. */
export function headPoint(t: TraceTable, f: number): Point {
  'worklet';
  const n = t.fracs.length;
  if (f <= 0) return { x: t.xs[0]!, y: t.ys[0]! };
  if (f >= 1) return { x: t.xs[n - 1]!, y: t.ys[n - 1]! };
  let i = 1;
  while (i < n - 1 && t.fracs[i]! < f) i++;
  const f0 = t.fracs[i - 1]!;
  const k = (f - f0) / (t.fracs[i]! - f0);
  return { x: t.xs[i - 1]! + (t.xs[i]! - t.xs[i - 1]!) * k, y: t.ys[i - 1]! + (t.ys[i]! - t.ys[i - 1]!) * k };
}

/** Seconds between two beats: a steady 75 bpm (reviewer 2026-12-21: an uneven gap read as dropped beats). */
export const RR_S = 0.8;
/** One loop of the trace: BEATS evenly spaced beats, no pause, so the rhythm never stutters. */
export const BEAT_PERIOD_S = BEATS * RR_S;

export type Beat = { x: number; y: number; age: number };

/**
 * The latest and the previous R spike the head (length fraction 0..1, looping) has passed, with their age in seconds.
 * Two, so a shockwave keeps spreading after the next beat fires. Before the first spike of a loop, the beats come from
 * the end of the previous loop. Runs on the UI thread.
 */
export function recentBeats(t: TraceTable, head: number, period: number): [Beat, Beat] {
  'worklet';
  const n = t.spikes.length;
  let i = n - 1;
  while (i >= 0 && t.spikes[i]!.frac > head) i--;
  const at = (k: number): Beat => {
    const wrapped = k < 0;
    const s = t.spikes[(k + n) % n]!;
    return { x: s.x, y: s.y, age: (head + (wrapped ? 1 : 0) - s.frac) * period };
  };
  return [at(i), at(i - 1)];
}

/** '#RRGGBB' to 0..1 RGB, for shader uniforms. */
export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * The living aurora (SkSL, runs on the GPU). Raj 2026-12-20 "more crazy animations", 2026-12-21 "crazier, client should
 * like it", then an independent review the same day. It reads as a patient monitor, not stock sparkles:
 *  - a domain-warped noise field in the brand navy/blue/indigo family over the 135deg base;
 *  - a power-on reveal: a scan line wipes down the first time the banner shows (u_boot 0..1);
 *  - each R spike sends a shockwave that BENDS the aurora outward (refraction, like heat haze) with a thin ring, and
 *    the banner breathes "lub-dub" (two soft bumps 120 ms apart); the crosses twinkle on the same beat;
 *  - a faint monitor grid lights up around the bright head of the ECG line and under the shockwave;
 *  - a tap sends the same bending ring out from the finger;
 *  - medical crosses rising at two depths, following the tilt; a soft glow under the finger.
 * The final colour is capped in brightness so the white headline keeps its contrast whatever stacks up.
 * Works in points: fc is divided by u_scale (the canvas is drawn at a lower resolution and scaled up).
 */
export const AURORA_SKSL = `
uniform float2 u_res;
uniform float u_scale;
uniform float u_time;
uniform float2 u_tilt;
uniform float2 u_touch;
uniform float u_touchAmt;
uniform float3 u_beat0;
uniform float3 u_beat1;
uniform float2 u_headPt;
uniform float2 u_ripple;
uniform float u_rippleAge;
uniform float u_boot;
uniform float3 c_deep;
uniform float3 c_mid;
uniform float3 c_edge;
uniform float3 c_brand;
uniform float3 c_indigo;
uniform float3 c_sky;

float hash(float2 p) {
  p = fract(p * float2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float a = hash(i);
  float b = hash(i + float2(1.0, 0.0));
  float c = hash(i + float2(0.0, 1.0));
  float d = hash(i + float2(1.0, 1.0));
  float2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(float2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = p * 2.03 + float2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float crossShape(float2 p, float size, float thick) {
  float2 d = abs(p);
  float h = step(d.x, size) * step(d.y, thick);
  float v = step(d.x, thick) * step(d.y, size);
  return max(h, v);
}

// Crosses rising through a grid of cells. The scroll wraps every 64 cells so the numbers stay small on long sessions.
float crosses(float2 fc, float cell, float speed, float2 shift, float seed) {
  float2 p = fc + shift;
  p.y = mod(p.y + u_time * speed, cell * 64.0);
  float2 id = floor(p / cell);
  float r = hash(id + seed);
  if (r > 0.28) return 0.0;
  float2 centre = (id + 0.25 + 0.5 * float2(hash(id + seed + 3.1), hash(id + seed + 7.7))) * cell;
  float twinkle = 0.55 + 0.45 * sin(mod(u_time, 628.3) * (0.8 + r * 3.0) + r * 40.0);
  float size = cell * (0.07 + r * 0.12);
  float2 o = p - centre;
  float halo = exp(-dot(o, o) / (size * size * 1.6)) * 0.45;
  return (crossShape(o, size, size * 0.3) + halo) * twinkle;
}

// A thin ring of radius rad around c, softness w (pt). 0..1.
float ring(float2 fc, float2 c, float rad, float w) {
  float d = distance(fc, c) - rad;
  return exp(-(d * d) / (2.0 * w * w));
}

// A shockwave born age seconds ago at c: its ring strength (fading), for refraction and light.
float wave(float2 fc, float2 c, float age, float speed) {
  if (age > 2.0) return 0.0;
  return ring(fc, c, age * speed, 3.0 + age * 16.0) * exp(-age * 1.8);
}

// Lub-dub: two soft bumps 120 ms apart after each R spike.
float lubdub(float age) {
  return exp(-age * 14.0) + 0.65 * exp(-abs(age - 0.12) * 16.0) * step(0.12, age);
}

half4 main(float2 fcPx) {
  float2 fc = fcPx / u_scale;
  float2 uv = fc / u_res;
  float aspect = u_res.x / u_res.y;
  float speed = u_res.x * 0.55;

  // The shockwaves (last two beats) and the tap ripple push the aurora outward where their ring passes.
  float w0 = wave(fc, u_beat0.xy, u_beat0.z, speed);
  float w1 = wave(fc, u_beat1.xy, u_beat1.z, speed);
  float wr = u_rippleAge < 2.5 ? ring(fc, u_ripple, u_rippleAge * u_res.x * 0.42, 4.0 + u_rippleAge * 10.0)
                                   * exp(-u_rippleAge * 0.85) : 0.0;
  float2 bend = normalize(fc - u_beat0.xy + 0.001) * w0 + normalize(fc - u_beat1.xy + 0.001) * w1
              + normalize(fc - u_ripple + 0.001) * wr * 1.4;

  float2 p = float2(uv.x * aspect, uv.y) * 1.5 + u_tilt * 0.18 - bend * 0.06;
  float t = u_time * 0.07;

  float2 q = float2(noise(p * 1.3 + float2(0.0, t)), noise(p * 1.3 + float2(5.2, 1.3) - t));
  float2 r = float2(fbm(p + 3.0 * q + float2(1.7, 9.2) + t * 1.3), fbm(p + 3.0 * q + float2(8.3, 2.8) - t * 0.9));
  float f = fbm(p + 3.0 * r);

  float diag = clamp((uv.x + uv.y) * 0.5, 0.0, 1.0);
  float3 col = mix(c_deep, c_mid, smoothstep(0.0, 0.55, diag));
  col = mix(col, c_edge, smoothstep(0.5, 1.0, diag) * 0.85);
  col = mix(col, c_brand, clamp(f * f * 1.9, 0.0, 1.0) * 0.7);
  col = mix(col, c_indigo, clamp(length(q) - 0.5, 0.0, 1.0) * 0.6);
  col += c_sky * pow(clamp(r.x * 1.15, 0.0, 1.0), 4.0) * 0.45;

  // The whole banner breathes with the heart.
  float beat = lubdub(u_beat0.z);
  col *= 1.0 + beat * 0.10;

  // Thin light on the shockwave and tap rings, and a glow at the spike as it fires.
  col += c_sky * (w0 + w1) * 0.30 + c_sky * wr * 0.6;
  col += c_sky * exp(-distance(fc, u_beat0.xy) / (u_res.x * 0.07)) * exp(-u_beat0.z * 4.0) * 0.45;

  // A faint monitor grid (12 pt squares) that lights up around the bright head and under the shockwaves.
  float2 g = abs(fract(fc / 12.0) - 0.5);
  float gridLine = smoothstep(0.42, 0.5, max(g.x, g.y));
  float lit = 0.018 + exp(-distance(fc, u_headPt) / (u_res.x * 0.10)) * 0.22 + (w0 + w1) * 0.25;
  col += c_sky * gridLine * lit;

  float d = distance(fc, u_touch);
  float glowR = u_res.x * 0.22;
  col += c_sky * u_touchAmt * exp(-(d * d) / (2.0 * glowR * glowR)) * 0.45;

  float2 tiltPx = u_tilt * u_res.x;
  float stars = crosses(fc, u_res.x * 0.20, 8.0, tiltPx * 0.03, 1.0) * 0.15
              + crosses(fc, u_res.x * 0.30, 15.0, tiltPx * 0.07, 41.0) * 0.22;
  col += float3(stars) * (1.0 + beat * 1.2);

  float vig = smoothstep(1.25, 0.25, distance(uv, float2(0.45, 0.35)));
  col *= 0.82 + 0.18 * vig;

  // Power-on: below the scan line the banner is still dark; the line itself glows as it wipes down.
  float scanY = u_boot * u_res.y * 1.15;
  float below = smoothstep(scanY - 6.0, scanY + 6.0, fc.y);
  col = mix(col, col * 0.25, below * step(u_boot, 0.999));
  col += c_sky * exp(-abs(fc.y - scanY) / 5.0) * (1.0 - u_boot) * 0.9;

  // Brightness cap (reviewer: stacked effects reached near-white behind white text).
  float lum = dot(col, float3(0.2126, 0.7152, 0.0722));
  col *= min(1.0, 0.52 / max(lum, 0.001));
  return half4(half3(clamp(col, 0.0, 0.92)), 1.0);
}
`;
