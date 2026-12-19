// Tilt parallax for the Home hero: the phone's motion sensor moves the aurora a few points as the phone tilts.
// Listens at ~30 Hz only while `enabled` (Home on screen, app in front, no Reduce Motion) and the sensor exists.
// The first reading is the resting angle, so holding the phone at any angle starts centred.
import { DeviceMotion } from 'expo-sensors';
import { useEffect } from 'react';
import { type SharedValue, useSharedValue, withSpring } from 'react-native-reanimated';

/** Update interval in ms (~30 Hz: smooth enough, cheap on the battery). */
export const TILT_INTERVAL_MS = 33;
/** Radians of tilt that reach the full offset. */
const FULL_TILT = 0.5;
const SPRING = { damping: 20, stiffness: 90, mass: 1 } as const;

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/** Returns the tilt as -1..1 on each axis (x: left/right, y: forward/back), springing back to 0 when disabled. */
export function useTiltParallax(enabled: boolean): { x: SharedValue<number>; y: SharedValue<number> } {
  const x = useSharedValue(0);
  const y = useSharedValue(0);

  useEffect(() => {
    if (!enabled) {
      x.set(withSpring(0, SPRING));
      y.set(withSpring(0, SPRING));
      return undefined;
    }
    let cancelled = false;
    let sub: { remove: () => void } | null = null;
    let restBeta: number | null = null;
    void DeviceMotion.isAvailableAsync()
      .then((available) => {
        if (cancelled || !available) return;
        DeviceMotion.setUpdateInterval(TILT_INTERVAL_MS);
        sub = DeviceMotion.addListener((event) => {
          const rotation = event.rotation;
          if (!rotation) return;
          if (restBeta === null) restBeta = rotation.beta;
          x.set(withSpring(clamp(rotation.gamma / FULL_TILT), SPRING));
          y.set(withSpring(clamp((rotation.beta - restBeta) / FULL_TILT), SPRING));
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [enabled, x, y]);

  return { x, y };
}
