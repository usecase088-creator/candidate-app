// Web build of the hero's GPU layer (review 2026-12-20, bug #2): Skia on web needs CanvasKit loaded first, which the
// app does not do (Expo web is only used for quick Playwright checks). The navy base gradient under this layer
// (HeroAurora) is the web banner, so nothing is drawn here. Same props as HeroCanvas.tsx.
import type { SharedValue } from 'react-native-reanimated';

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
};

export function HeroCanvas(_props: Props): null {
  return null;
}
