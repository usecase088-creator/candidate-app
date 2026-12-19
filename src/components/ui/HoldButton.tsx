// Hold to confirm (client list 2026-12-18, "Let go early and it drains back. Safer deletes."): for answers that cannot
// be undone. A red fill grows across the outline button while it is held and the action fires only when it is full;
// letting go early drains it back. A plain tap shows the hint ("Hold to decline") for a moment.
// Touch only, no gesture library: Pressable's press-in / press-out. A scroll takes the touch away from the Pressable,
// which ends the press, so scrolling past the button can never confirm it.
// A screen reader user, or someone with Reduce Motion, gets the old "are you sure?" dialog (D26) on a normal tap; the
// screen reader's activate action asks with the same dialog.
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { colors, radius, spacing, touchSlop } from '@/theme/tokens';

import { pressableRipple } from './pressableRipple';
import { AppText } from './Text';

/** How long the button must be held. */
export const HOLD_MS = 1000;
const DRAIN_MS = 300;
const HINT_MS = 1600;
const A11Y_HINT = 'Press and hold to confirm. This cannot be undone.';

type Size = 'sm' | 'md';
const SIZES: Record<Size, { minHeight: number; paddingHorizontal: number }> = {
  md: { minHeight: 44, paddingHorizontal: spacing['4'] },
  sm: { minHeight: 36, paddingHorizontal: spacing['3'] },
};

export type HoldButtonProps = {
  testID: string;
  label: string;
  /** Shown in place of the label after a plain tap, e.g. "Hold to decline". */
  hint: string;
  accessibilityLabel?: string;
  /** The "are you sure?" dialog for screen readers and Reduce Motion; resolves true to go ahead. */
  confirmDialog: () => Promise<boolean>;
  onConfirm: () => void;
  disabled?: boolean;
  size?: Size;
  fullWidth?: boolean;
};

/** True while the phone's screen reader runs (TalkBack / VoiceOver). */
function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isScreenReaderEnabled()
      .then((value) => {
        if (alive) setOn(value);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);
  return on;
}

export function HoldButton({
  testID,
  label,
  hint,
  accessibilityLabel,
  confirmDialog,
  onConfirm,
  disabled = false,
  size = 'sm',
  fullWidth = false,
}: HoldButtonProps) {
  const reduceMotion = useReducedMotion();
  const screenReader = useScreenReader();
  const fallback = reduceMotion || screenReader;
  const fill = useSharedValue(0);
  const [width, setWidth] = useState(0);
  const [hinting, setHinting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const done = useRef(false);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    [],
  );

  const ask = async () => {
    if (disabled) return;
    if (await confirmDialog()) onConfirm();
  };

  const start = () => {
    if (disabled || fallback) return;
    done.current = false;
    fill.set(withTiming(1, { duration: HOLD_MS, easing: Easing.linear }));
    if (timer.current) clearTimeout(timer.current);
    // The timer decides, not the animation: the action never waits on a frame callback.
    timer.current = setTimeout(() => {
      timer.current = null;
      done.current = true;
      haptic('success');
      onConfirm();
    }, HOLD_MS);
  };

  const stop = () => {
    if (fallback) return;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    fill.set(withTiming(0, { duration: done.current ? 0 : DRAIN_MS, easing: Easing.out(Easing.quad) }));
  };

  const tap = () => {
    if (fallback) {
      void ask();
      return;
    }
    if (done.current) return;
    haptic('selection');
    setHinting(true);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHinting(false), HINT_MS);
  };

  const onAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'activate') void ask();
  };

  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const text = hinting ? hint : label;
  const fg = disabled ? colors.mutedForeground : colors.destructiveOutlineText;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={fallback ? undefined : A11Y_HINT}
      accessibilityState={{ disabled }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={onAction}
      disabled={disabled}
      onPressIn={start}
      onPressOut={stop}
      onPress={tap}
      onLayout={onLayout}
      android_ripple={fallback ? pressableRipple : undefined}
      hitSlop={{ top: touchSlop(SIZES[size].minHeight), bottom: touchSlop(SIZES[size].minHeight) }}
      style={[
        styles.base,
        SIZES[size],
        fullWidth ? styles.fullWidth : styles.hug,
        disabled ? styles.disabled : styles.enabled,
      ]}
    >
      {fallback ? <View testID={`${testID}.fallback`} /> : null}
      <AppText variant="button" align="center" style={{ color: fg }} numberOfLines={1}>
        {text}
      </AppText>
      {/* The fill, with a white copy of the label laid out at the full button width so it lines up exactly. */}
      <Animated.View
        testID={`${testID}.fill`}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.fill, fillStyle]}
      >
        <View style={[styles.fillInner, SIZES[size], { width }]}>
          <AppText variant="button" align="center" style={styles.fillText} numberOfLines={1}>
            {text}
          </AppText>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  enabled: { backgroundColor: colors.surface, borderColor: colors.destructiveOutlineEdge },
  disabled: { backgroundColor: colors.muted, borderColor: colors.muted },
  fullWidth: { alignSelf: 'stretch' },
  hug: { alignSelf: 'flex-start' },
  fill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    backgroundColor: colors.destructive,
  },
  fillInner: { position: 'absolute', top: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  fillText: { color: colors.destructiveForeground },
});
