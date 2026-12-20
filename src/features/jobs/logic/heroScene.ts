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

/** '#RRGGBB' to 0..1 RGB, for shader uniforms. */
export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * Raj 2026-12-21 ("make the banner crazier, client should like it"): a shockwave ring from each heartbeat spike with a
 * short flash, a ring rippling out from a tap, a soft diagonal light sweep, glowing crosses and richer colour.
 *
 * The living aurora (SkSL, runs on the GPU): a domain-warped noise field in the brand navy/blue/indigo family over the
 * 135deg base, light glints where the field folds, a soft glow under the finger, and small medical crosses rising
 * slowly at three depths (nearer ones move more with the tilt). Kept dark enough that white text stays readable.
 */
export const AURORA_SKSL = `
uniform float2 u_res;
uniform float u_time;
uniform float2 u_tilt;
uniform float2 u_touch;
uniform float u_touchAmt;
uniform float u_head;
uniform float u_ecgY;
uniform float u_ecgAmp;
uniform float u_headSeconds;
uniform float2 u_ripple;
uniform float u_rippleAge;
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

float crosses(float2 fc, float cell, float speed, float2 shift, float seed) {
  float2 p = fc + shift;
  p.y += u_time * speed;
  float2 id = floor(p / cell);
  float r = hash(id + seed);
  if (r > 0.28) return 0.0;
  float2 centre = (id + 0.25 + 0.5 * float2(hash(id + seed + 3.1), hash(id + seed + 7.7))) * cell;
  float twinkle = 0.55 + 0.45 * sin(u_time * (0.8 + r * 3.0) + r * 40.0);
  float size = cell * (0.07 + r * 0.12);
  float2 o = p - centre;
  float halo = exp(-dot(o, o) / (size * size * 1.6)) * 0.45;
  return (crossShape(o, size, size * 0.3) + halo) * twinkle;
}

// A thin bright ring of radius rad around c, softness w (px).
float ring(float2 fc, float2 c, float rad, float w) {
  float d = distance(fc, c) - rad;
  return exp(-(d * d) / (2.0 * w * w));
}

half4 main(float2 fc) {
  float2 uv = fc / u_res;
  float aspect = u_res.x / u_res.y;
  float2 p = float2(uv.x * aspect, uv.y) * 1.5 + u_tilt * 0.18;
  float t = u_time * 0.07;

  float2 q = float2(fbm(p + float2(0.0, t)), fbm(p + float2(5.2, 1.3) - t));
  float2 r = float2(fbm(p + 3.0 * q + float2(1.7, 9.2) + t * 1.3), fbm(p + 3.0 * q + float2(8.3, 2.8) - t * 0.9));
  float f = fbm(p + 3.0 * r);

  float diag = clamp((uv.x + uv.y) * 0.5, 0.0, 1.0);
  float3 col = mix(c_deep, c_mid, smoothstep(0.0, 0.55, diag));
  col = mix(col, c_edge, smoothstep(0.5, 1.0, diag) * 0.85);
  col = mix(col, c_brand, clamp(f * f * 1.9, 0.0, 1.0) * 0.7);
  col = mix(col, c_indigo, clamp(length(q) - 0.5, 0.0, 1.0) * 0.6);
  col += c_sky * pow(clamp(r.x * 1.15, 0.0, 1.0), 4.0) * 0.45;

  // Heartbeat shockwave: as the bright segment passes an R spike (the middle of each beat), a ring bursts from the
  // spike and the whole banner flashes a little, like a monitor beat.
  float beatPos = u_head * float(${BEATS}) - 0.5;
  float k = floor(beatPos);
  if (k >= 0.0 && k < float(${BEATS})) {
    float age = (beatPos - k) / float(${BEATS}) * u_headSeconds;
    float pulse = exp(-age * 3.5);
    float2 spike = float2((k + 0.5) / float(${BEATS}) * u_res.x, u_ecgY - u_ecgAmp);
    col += c_sky * ring(fc, spike, age * u_res.x * 0.75, 3.0 + age * 14.0) * pulse * 0.8;
    float echo = max(age - 0.18, 0.0);
    col += c_sky * ring(fc, spike, echo * u_res.x * 0.75, 3.0 + echo * 14.0) * exp(-echo * 3.5) * step(0.18, age) * 0.45;
    col += c_brand * pulse * 0.10;
    col += c_sky * exp(-distance(fc, spike) / (u_res.x * 0.08)) * pulse * 0.5;
  }

  // A tap sends two rings out from the finger, slow enough for the eye to follow.
  if (u_rippleAge < 2.5) {
    col += c_sky * ring(fc, u_ripple, u_rippleAge * u_res.x * 0.42, 4.0 + u_rippleAge * 10.0)
         * exp(-u_rippleAge * 1.1) * 0.75;
    float r2 = max(u_rippleAge - 0.25, 0.0);
    col += c_brand * ring(fc, u_ripple, r2 * u_res.x * 0.42, 3.0 + r2 * 10.0)
         * exp(-r2 * 1.3) * step(0.25, u_rippleAge) * 0.5;
  }

  // A soft light sweep crosses the banner diagonally every 8 seconds.
  float sweep = (uv.x * 0.8 + uv.y * 0.45) - (fract(u_time / 8.0) * 2.6 - 0.6);
  col += float3(0.55, 0.75, 1.0) * exp(-sweep * sweep * 60.0) * 0.12;

  float d = distance(fc, u_touch);
  float glowR = u_res.x * 0.22;
  col += c_sky * u_touchAmt * exp(-(d * d) / (2.0 * glowR * glowR)) * 0.45;

  float2 tiltPx = u_tilt * u_res.x;
  float stars = crosses(fc, u_res.x * 0.16, 6.0, tiltPx * 0.02, 1.0) * 0.12
              + crosses(fc, u_res.x * 0.22, 10.0, tiltPx * 0.04, 17.0) * 0.17
              + crosses(fc, u_res.x * 0.30, 16.0, tiltPx * 0.07, 41.0) * 0.22;
  col += float3(stars);

  float vig = smoothstep(1.25, 0.25, distance(uv, float2(0.45, 0.35)));
  col *= 0.82 + 0.18 * vig;
  return half4(half3(clamp(col, 0.0, 0.92)), 1.0);
}
`;
