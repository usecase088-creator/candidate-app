// The GPU layer of the Home hero (Raj 2026-12-20 "more crazy animations", 2026-12-21 "crazier", reviewed the same day),
// drawn with React Native Skia in two canvases:
//  1. the living aurora (AURORA_SKSL in heroScene), drawn at half resolution and scaled up: a noise aurora in the brand
//     family, a power-on scan line, heartbeat shockwaves that bend it, a lub-dub breath, a monitor grid lit around the
//     ECG head, a tap ripple, rising medical crosses following the tilt, a glow under the finger;
//  2. the heartbeat (ECG) trace at full resolution, behind the "Live" pill: a faint trace, a bright segment looping it
//     at a steady 75 bpm (two pieces so it wraps without a pause) and a glowing head dot.
// Time only advances while `running` (Home on screen, app in front, no Reduce Motion); otherwise the frame holds still.
import { BlurMask, Canvas, Circle, Fill, Group, Path, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import {
  Easing,
  type SharedValue,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { hero } from '@/theme/tokens';

import { AURORA_SKSL, BEAT_PERIOD_S, ecgSvgPath, headPoint, recentBeats, rgb, traceTable } from '../logic/heroScene';

const effect = Skia.RuntimeEffect.Make(AURORA_SKSL);

/** The ECG row: centred on the "Live" pill row, spikes 16 pt tall. */
export const ECG_BASELINE = 34;
const ECG_AMP = 16;
/** The bright segment is 22% of the trace. It loops the trace with no pause: a steady 75 bpm (review 2026-12-21). */
const ECG_WINDOW = 0.22;
/** The shader's own clock starts at the top of a loop (12 s is a whole number of 2.4 s loops). */
const TIME_START = 12;
/** The aurora is drawn at half resolution and scaled up (a quarter of the GPU work; the field is soft anyway). */
const AURORA_SCALE = 0.5;
/** The power-on scan line takes 1.1 s, the first time the banner shows live. */
const BOOT_MS = 1100;
/** Beat age the shader treats as "long over" (no ring, no flash) for the still frame. */
const NO_BEAT = 9;

const COLORS = {
  c_deep: rgb(hero.base.colors[0]),
  c_mid: rgb(hero.base.colors[1]),
  c_edge: rgb(hero.base.colors[2]),
  c_brand: rgb(hero.blobs[0]),
  c_sky: rgb(hero.blobs[1]),
  c_indigo: rgb(hero.blobs[2]),
};

type Props = {
  testID: string;
  width: number;
  height: number;
  running: boolean;
  tiltX: SharedValue<number>;
  tiltY: SharedValue<number>;
  touchX: SharedValue<number>;
  touchY: SharedValue<number>;
  touchAmt: SharedValue<number>;
  /** Where the last tap was (hero coordinates) and how long ago, in seconds (2.5+: no ripple). */
  rippleX: SharedValue<number>;
  rippleY: SharedValue<number>;
  rippleAge: SharedValue<number>;
};

export function HeroCanvas({
  testID,
  width,
  height,
  running,
  tiltX,
  tiltY,
  touchX,
  touchY,
  touchAmt,
  rippleX,
  rippleY,
  rippleAge,
}: Props) {
  const time = useSharedValue(TIME_START);
  const live = useSharedValue(running);
  const clock = useFrameCallback((frame) => {
    const dt = Math.min(frame.timeSincePreviousFrame ?? 16, 64) / 1000;
    time.set(time.get() + dt);
  }, false);

  useEffect(() => {
    live.set(running);
    clock.setActive(running);
    return () => clock.setActive(false);
  }, [clock, live, running]);

  // Power-on, once: only if the banner is live the first time it shows; a paused or still banner is never dark.
  const boot = useSharedValue(running ? 0 : 1);
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    boot.set(running ? withTiming(1, { duration: BOOT_MS, easing: Easing.out(Easing.quad) }) : 1);
  }, [boot, running]);

  const trace = useMemo(() => Skia.Path.MakeFromSVGString(ecgSvgPath(width, ECG_BASELINE, ECG_AMP)), [width]);
  const table = useMemo(() => traceTable(width, ECG_BASELINE, ECG_AMP), [width]);

  // The bright head loops the trace by length (Skia trims by length), one loop per BEAT_PERIOD_S.
  const head = useDerivedValue(() => (time.get() % BEAT_PERIOD_S) / BEAT_PERIOD_S);
  const uniforms = useDerivedValue(() => {
    const h = head.get();
    const on = live.get();
    const [b0, b1] = recentBeats(table, h, BEAT_PERIOD_S);
    const hp = headPoint(table, h);
    return {
      u_res: [width, height],
      u_scale: AURORA_SCALE,
      u_time: time.get(),
      u_tilt: [tiltX.get(), tiltY.get()],
      u_touch: [touchX.get(), touchY.get()],
      u_touchAmt: touchAmt.get(),
      u_beat0: [b0.x, b0.y, on ? b0.age : NO_BEAT],
      u_beat1: [b1.x, b1.y, on ? b1.age : NO_BEAT],
      u_headPt: on ? [hp.x, hp.y] : [-1000, -1000],
      u_ripple: [rippleX.get(), rippleY.get()],
      u_rippleAge: rippleAge.get(),
      u_boot: boot.get(),
      ...COLORS,
    };
  });
  // The bright segment: [head - window, head], plus the piece that wraps from the right end while the head is near
  // the left (the trace's ends meet on the baseline, so the loop is seamless).
  const startA = useDerivedValue(() => Math.max(0, head.get() - ECG_WINDOW));
  const endA = useDerivedValue(() => head.get());
  const startB = useDerivedValue(() => (head.get() < ECG_WINDOW ? 1 + head.get() - ECG_WINDOW : 1));
  const dotX = useDerivedValue(() => headPoint(table, head.get()).x);
  const dotY = useDerivedValue(() => headPoint(table, head.get()).y);

  const lowRes = {
    width: Math.ceil(width * AURORA_SCALE),
    height: Math.ceil(height * AURORA_SCALE),
    transform: [{ scale: 1 / AURORA_SCALE }],
  };

  return (
    <>
      <Canvas testID={testID} style={[styles.lowRes, lowRes]} pointerEvents="none">
        {effect ? (
          <Fill>
            <Shader source={effect} uniforms={uniforms} />
          </Fill>
        ) : null}
      </Canvas>
      <Canvas testID={`${testID}.ecg`} style={StyleSheet.absoluteFill} pointerEvents="none">
        {trace ? (
          <Group>
            <Path path={trace} style="stroke" strokeWidth={1.2} color={hero.ecgFaint} strokeJoin="round" />
            {running ? (
              <>
                {[
                  { key: 'a', start: startA, end: endA },
                  { key: 'b', start: startB, end: 1 },
                ].map((seg) => (
                  <Group key={seg.key}>
                    <Path
                      path={trace}
                      style="stroke"
                      strokeWidth={6}
                      color={hero.ecgGlow}
                      strokeCap="round"
                      strokeJoin="round"
                      start={seg.start}
                      end={seg.end}
                    >
                      <BlurMask blur={6} style="normal" />
                    </Path>
                    <Path
                      path={trace}
                      style="stroke"
                      strokeWidth={2}
                      color={hero.ecg}
                      strokeCap="round"
                      strokeJoin="round"
                      start={seg.start}
                      end={seg.end}
                    />
                  </Group>
                ))}
                <Circle cx={dotX} cy={dotY} r={7} color={hero.ecgGlow}>
                  <BlurMask blur={7} style="normal" />
                </Circle>
                <Circle cx={dotX} cy={dotY} r={2.6} color="#FFFFFF" />
              </>
            ) : null}
          </Group>
        ) : null}
      </Canvas>
    </>
  );
}

const styles = StyleSheet.create({
  lowRes: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top left' },
});
