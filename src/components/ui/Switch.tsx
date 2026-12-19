// Client UI round (Dec 2026, "toggle squash"): our own switch, the same on both platforms. The knob slides on a
// spring and stretches as it travels (scaleX up to 1.35, scaleY down to 0.85 at mid-travel, following sin(pi * p)),
// then lands round. Off track = controlBorder (3:1 outline, R3 a11y), on = brand. Reduce Motion: it jumps.
// Without `onValueChange` it only draws the state (the row around it is the control, as in Settings).
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { colors, radius } from '@/theme/tokens';

import { PressableScale } from './PressableScale';

const TRACK_W = 52;
const TRACK_H = 32;
const THUMB = 26;
const INSET = (TRACK_H - THUMB) / 2;
/** How far the knob travels from off to on. */
export const THUMB_TRAVEL = TRACK_W - THUMB - 2 * INSET;
const SPRING = { damping: 15, stiffness: 220, mass: 1 } as const;

type Props = {
  testID: string;
  value: boolean;
  onValueChange?: (value: boolean) => void;
  accessibilityLabel?: string;
  disabled?: boolean;
};

export function Switch({ testID, value, onValueChange, accessibilityLabel, disabled }: Props) {
  const reduceMotion = useReducedMotion();
  const p = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    p.set(reduceMotion ? (value ? 1 : 0) : withSpring(value ? 1 : 0, SPRING));
  }, [value, reduceMotion, p]);

  const thumbStyle = useAnimatedStyle(() => {
    const t = p.get();
    const squash = Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
    return {
      transform: [
        { translateX: t * THUMB_TRAVEL },
        { scaleX: 1 + 0.35 * squash },
        { scaleY: 1 - 0.15 * squash },
      ],
    };
  });

  const track = (
    <View
      testID={onValueChange ? `${testID}.track` : testID}
      style={[styles.track, { backgroundColor: value ? colors.brand : colors.controlBorder }]}
    >
      <Animated.View testID={`${testID}.thumb`} style={[styles.thumb, thumbStyle]} />
    </View>
  );

  if (!onValueChange) {
    return (
      <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        {track}
      </View>
    );
  }
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      haptic="selection"
      pressScale={0.96}
      hitSlop={(48 - TRACK_H) / 2}
      onPress={() => onValueChange(!value)}
    >
      {track}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  track: { width: TRACK_W, height: TRACK_H, borderRadius: radius.full, padding: INSET },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.surface,
    shadowColor: colors.foreground,
    shadowOpacity: 0.18,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
