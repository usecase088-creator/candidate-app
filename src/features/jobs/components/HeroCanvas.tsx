// The GPU layer of the Home hero (Raj 2026-12-20: "more crazy animations"), drawn with React Native Skia in one canvas:
//  1. the living aurora: a domain-warped noise shader in the brand navy/blue/indigo family, with medical crosses rising
//     at three depths, following the phone's tilt, and glowing softly under the finger (AURORA_SKSL in heroScene);
//  2. a heartbeat (ECG) trace across the top row, behind the "Live" pill: a faint full trace plus a bright glowing
//     segment that runs along it, like a patient monitor.
//  3. Raj 2026-12-21 ("make the banner crazier"): a shockwave ring and a short flash at each heartbeat spike, a ring
//     rippling out from a tap, and a soft light sweep (all in the shader).
// Time only advances while `running` (Home on screen, app in front, no Reduce Motion); otherwise the frame holds still.
import { BlurMask, Canvas, Fill, Group, Path, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import {
  cancelAnimation,
  Easing,
  type SharedValue,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { hero } from '@/theme/tokens';

import { AURORA_SKSL, ecgSvgPath, rgb } from '../logic/heroScene';

const effect = Skia.RuntimeEffect.Make(AURORA_SKSL);

/** The ECG row: centred on the "Live" pill row, spikes 16 pt tall. */
export const ECG_BASELINE = 34;
const ECG_AMP = 16;
/** The bright segment is 22% of the trace; one pass takes 2.6 s, then 0.8 s of flat line. */
const ECG_WINDOW = 0.22;
const ECG_PASS_MS = 2600;
const ECG_GAP_MS = 800;
/** Seconds the bright head takes per unit of trace (it runs 0 to 1 + window in one pass). */
const HEAD_SECONDS = ECG_PASS_MS / 1000 / (1 + ECG_WINDOW);
/** The shader's own clock starts at a busy-looking moment instead of 0. */
const TIME_START = 12;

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
  const clock = useFrameCallback((frame) => {
    const dt = Math.min(frame.timeSincePreviousFrame ?? 16, 64) / 1000;
    time.set(time.get() + dt);
  }, false);

  useEffect(() => {
    clock.setActive(running);
    return () => clock.setActive(false);
  }, [clock, running]);

  const trace = useMemo(() => Skia.Path.MakeFromSVGString(ecgSvgPath(width, ECG_BASELINE, ECG_AMP)), [width]);

  // The bright segment's head runs from 0 to 1 + window, so it fully leaves the right edge before the gap.
  const head = useSharedValue(0);
  useEffect(() => {
    if (!running) {
      cancelAnimation(head);
      head.set(0);
      return undefined;
    }
    head.set(
      withRepeat(
        withSequence(
          withTiming(0, { duration: 0 }),
          withDelay(ECG_GAP_MS, withTiming(1 + ECG_WINDOW, { duration: ECG_PASS_MS, easing: Easing.linear })),
        ),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(head);
  }, [running, head]);
  // Raj 2026-12-21: the shader draws a shockwave from each spike as the bright segment passes it (u_head), and a ring
  // from the last tap.
  const uniforms = useDerivedValue(() => ({
    u_res: [width, height],
    u_time: time.get(),
    u_tilt: [tiltX.get(), tiltY.get()],
    u_touch: [touchX.get(), touchY.get()],
    u_touchAmt: touchAmt.get(),
    u_head: head.get(),
    u_ecgY: ECG_BASELINE,
    u_ecgAmp: ECG_AMP,
    u_headSeconds: HEAD_SECONDS,
    u_ripple: [rippleX.get(), rippleY.get()],
    u_rippleAge: rippleAge.get(),
    ...COLORS,
  }));
  const start = useDerivedValue(() => Math.max(0, head.get() - ECG_WINDOW));
  const end = useDerivedValue(() => Math.min(1, head.get()));

  return (
    <Canvas testID={testID} style={StyleSheet.absoluteFill} pointerEvents="none">
      {effect ? (
        <Fill>
          <Shader source={effect} uniforms={uniforms} />
        </Fill>
      ) : null}
      {trace ? (
        <Group>
          <Path path={trace} style="stroke" strokeWidth={1.2} color={hero.ecgFaint} strokeJoin="round" />
          {running ? (
            <>
              <Path
                path={trace}
                style="stroke"
                strokeWidth={6}
                color={hero.ecgGlow}
                strokeCap="round"
                strokeJoin="round"
                start={start}
                end={end}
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
                start={start}
                end={end}
              />
            </>
          ) : null}
        </Group>
      ) : null}
    </Canvas>
  );
}
