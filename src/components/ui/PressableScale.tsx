import { useCallback, useRef } from 'react';
import {
  type LayoutChangeEvent,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { type HapticKind, haptic } from '@/lib/haptics';
import { motion } from '@/theme/tokens';

import { pressableRipple } from './pressableRipple';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Magnetic press (client list 2026-12-18): how far the button leans toward the finger, and the most it moves. */
export const MAGNET = { factor: 0.15, max: 12, spring: { damping: 15, stiffness: 150, mass: 1 } } as const;

const round1 = (v: number) => Math.round(v * 10) / 10;
const clamp = (v: number) => Math.max(-MAGNET.max, Math.min(MAGNET.max, v));

/** The lean toward a finger at (x, y) on a w × h button: `factor` of the offset from the centre, capped. */
export function magnetPull(x: number, y: number, w: number, h: number, factor: number) {
  return { x: round1(clamp((x - w / 2) * factor)) || 0, y: round1(clamp((y - h / 2) * factor)) || 0 };
}

export type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  testID: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** What the press means (D32 haptic map). Default none: plain navigation taps stay silent. */
  haptic?: HapticKind;
  /** Scale while pressed; the default is the system value. 1 keeps only the opacity change. */
  pressScale?: number;
  /** Spring for the scale (press and release); the default has no bounce. Primary buttons pass a lighter one. */
  pressSpring?: { damping: number; stiffness: number; mass: number };
  /**
   * Magnetic press: the button leans toward the finger while pressed and springs back on release (touch version of
   * the web's magnetic button). Off with Reduce Motion.
   */
  magnetic?: boolean;
  /** Magnetic only: the finger's offset from the centre on press (0, 0 on release), for a child that leans further. */
  onMagnet?: (dx: number, dy: number) => void;
};

/**
 * The one press-feedback wrapper (D32): every row, card, chip, icon button and the search bar use it.
 * iOS: scale 0.97 + opacity 0.9 within a frame (UI thread, no bounce). Android: the same plus a ripple clipped to the
 * caller's shape. Reduce Motion: opacity only. The haptic fires with the press, before onPress runs.
 */
export function PressableScale({
  haptic: kind = 'none',
  pressScale = motion.pressScale,
  pressSpring = motion.spring,
  magnetic = false,
  onMagnet,
  onLayout,
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  accessibilityRole = 'button',
  style,
  children,
  accessibilityState,
  ...rest
}: PressableScaleProps) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const size = useRef({ width: 0, height: 0 });
  const magnetOn = magnetic && !reduceMotion;

  const animated = useAnimatedStyle(() => ({
    transform: magnetOn
      ? [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: scale.get() }]
      : [{ scale: scale.get() }],
    opacity: opacity.get(),
  }));

  const handleLayout = useCallback(
    (e: LayoutChangeEvent) => {
      size.current = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height };
      onLayout?.(e);
    },
    [onLayout],
  );

  const handleIn = useCallback<NonNullable<PressableProps['onPressIn']>>(
    (e) => {
      // .set(): the React Compiler-safe way to write a shared value (Reanimated 4).
      scale.set(reduceMotion ? 1 : withSpring(pressScale, pressSpring));
      opacity.set(withTiming(motion.pressOpacity, { duration: motion.duration.press }));
      if (magnetOn) {
        const { width, height } = size.current;
        const x = e.nativeEvent?.locationX ?? width / 2;
        const y = e.nativeEvent?.locationY ?? height / 2;
        const pull = magnetPull(x, y, width, height, MAGNET.factor);
        tx.set(withSpring(pull.x, MAGNET.spring));
        ty.set(withSpring(pull.y, MAGNET.spring));
        onMagnet?.(x - width / 2, y - height / 2);
      }
      onPressIn?.(e);
    },
    [magnetOn, onMagnet, onPressIn, opacity, pressScale, pressSpring, reduceMotion, scale, tx, ty],
  );

  const handleOut = useCallback<NonNullable<PressableProps['onPressOut']>>(
    (e) => {
      scale.set(withSpring(1, pressSpring));
      opacity.set(withTiming(1, { duration: motion.duration.press }));
      if (magnetOn) {
        tx.set(withSpring(0, MAGNET.spring));
        ty.set(withSpring(0, MAGNET.spring));
        onMagnet?.(0, 0);
      }
      onPressOut?.(e);
    },
    [magnetOn, onMagnet, onPressOut, opacity, pressSpring, scale, tx, ty],
  );

  const handlePress = useCallback<NonNullable<PressableProps['onPress']>>(
    (e) => {
      if (kind !== 'none') haptic(kind);
      onPress?.(e);
    },
    [kind, onPress],
  );

  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{
        ...accessibilityState,
        disabled: !!disabled || accessibilityState?.disabled === true,
      }}
      disabled={disabled}
      onPress={handlePress}
      onPressIn={handleIn}
      onPressOut={handleOut}
      onLayout={handleLayout}
      android_ripple={pressableRipple}
      style={[style, animated]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
