// The bottom tab button (client feedback 2026-12-21, "Touch is incomplete"): React Navigation's default button draws
// Android's borderless ripple, a circle wider than the bar that the bar's top edge cuts flat. This one has no ripple:
// the whole tab (icon + label) shrinks a little under the finger and springs back, the same spring as PressableScale,
// on the UI thread. The tab keeps its role, label, selected state and testID (the Maestro flows tap `tabs.*`).
import { useCallback } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { motion } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A tab is a quiet target: a touch smaller than a card's (0.97), but visible. */
export const TAB_PRESS_SCALE = 0.94;
export const TAB_PRESS_SPRING = motion.spring;

/**
 * What React Navigation hands to `tabBarButton` (its PlatformPressable props). The web-only and ripple props are
 * taken out below, so nothing but our own feedback reaches the Pressable.
 */
export type TabBarButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  href?: string;
  pressOpacity?: number;
  hoverEffect?: unknown;
  accessibilityLargeContentTitle?: string;
  accessibilityShowsLargeContentViewer?: boolean;
};

export function TabBarButton({
  children,
  style,
  onPressIn,
  onPressOut,
  // Not ours: the web link, the hover tint, the opacity press and the borderless ripple.
  href: _href,
  hoverEffect: _hover,
  pressOpacity: _opacity,
  android_ripple: _ripple,
  ...rest
}: TabBarButtonProps) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const handleIn = useCallback<NonNullable<PressableProps['onPressIn']>>(
    (e) => {
      if (!reduceMotion) scale.set(withSpring(TAB_PRESS_SCALE, TAB_PRESS_SPRING));
      onPressIn?.(e);
    },
    [onPressIn, reduceMotion, scale],
  );
  const handleOut = useCallback<NonNullable<PressableProps['onPressOut']>>(
    (e) => {
      scale.set(withSpring(1, TAB_PRESS_SPRING));
      onPressOut?.(e);
    },
    [onPressOut, scale],
  );

  return (
    <AnimatedPressable {...rest} onPressIn={handleIn} onPressOut={handleOut} style={[style, animated]}>
      {children}
    </AnimatedPressable>
  );
}
