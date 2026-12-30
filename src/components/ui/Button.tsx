import { LinearGradient } from 'expo-linear-gradient';
import { type SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, type PressableProps, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { type HapticKind } from '@/lib/haptics';
import { type ColorToken, colors, gradients, motion, radius, shadows, spacing, touchSlop } from '@/theme/tokens';

import { Icon } from './Icon';
import { Loader } from './Loader';
import { MAGNET, PressableScale } from './PressableScale';
import { AppText } from './Text';
import { useScreenFocused } from './useScreenFocused';

export type ButtonVariant =
  | 'primary'
  | 'brand'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive'
  | 'destructiveText'
  | 'destructiveOutline'
  | 'indigo'
  | 'indigoOutline'
  | 'gradient';
export type ButtonSize = 'lg' | 'md' | 'sm';

/** Button to progress (client list 2026-12-18): the bar height, the morph time and how long the check stays. */
export const PROGRESS = { bar: 6, morphMs: 250, successMs: 600, sweepMs: 1000, sweepWidth: 0.35 } as const;
/** Magnetic: the label leans this much further than the button (0.15 + 0.20 = 0.35 of the finger offset). */
const LABEL_LEAN = 0.2;
/**
 * Client review 2026-12-21 ("make the buttons stand out"), primary only. Sheen: a soft white band (35% wide, skewed
 * 18 degrees, 18% opacity) sweeps across when the button becomes enabled, again every ~6 s, `sweeps` times in all,
 * then rests (perf review 2026-12-25: an endless repeat on every primary button, hidden tabs included, never let the
 * UI thread idle). Only while the button's screen is focused, never on `sm` buttons inside rows. Press: a firmer 0.96
 * scale with a one-step darker navy, and a spring back with a little overshoot.
 */
export const SHEEN = { width: 0.35, skewDeg: 18, opacity: 0.18, sweepMs: 900, periodMs: 6000, sweeps: 3 } as const;
/** How far the skewed band's corners reach past its box, per point of button height. */
const SHEEN_LEAN = Math.tan((SHEEN.skewDeg * Math.PI) / 180) / 2;
export const PRESS = { scale: 0.96, spring: { damping: 10, stiffness: 260, mass: 1 } } as const;
const CHECK = { ios: 'checkmark', android: 'check', web: 'check' } as const;

/** `raised`: the website's shadow-soft under filled buttons (client review 2026-12-12, points 3 and 12). */
type VariantStyle = { bg: ColorToken | 'transparent'; fg: ColorToken; border?: ColorToken; raised?: boolean };

const VARIANTS: Record<ButtonVariant, VariantStyle> = {
  /** The one filled primary action per screen (navy). */
  primary: { bg: 'primary', fg: 'primaryForeground', raised: true },
  brand: { bg: 'brand', fg: 'brandForeground', raised: true },
  /** Tonal: the second action next to a primary. */
  secondary: { bg: 'fill', fg: 'foreground' },
  outline: { bg: 'surface', fg: 'foreground', border: 'border' },
  ghost: { bg: 'transparent', fg: 'foreground' },
  destructive: { bg: 'destructive', fg: 'destructiveForeground', raised: true },
  destructiveText: { bg: 'transparent', fg: 'errorText' },
  // Website interview answers (CandidateActionCard.tsx): red-200 outline Decline, indigo-600 Accept, indigo outline.
  destructiveOutline: { bg: 'surface', fg: 'destructiveOutlineText', border: 'destructiveOutlineEdge' },
  indigo: { bg: 'indigoSolid', fg: 'brandForeground', raised: true },
  indigoOutline: { bg: 'surface', fg: 'indigoText', border: 'indigoEdge' },
  // The gradient covers the fill; navy underneath while it draws.
  gradient: { bg: 'primary', fg: 'primaryForeground', raised: true },
};

/** D32: lg = screen CTAs, md = inline actions, sm = actions inside rows and cards. */
const SIZES: Record<ButtonSize, { minHeight: number; paddingHorizontal: number; paddingVertical: number }> = {
  lg: { minHeight: 48, paddingHorizontal: spacing['4'], paddingVertical: spacing['3'] },
  md: { minHeight: 44, paddingHorizontal: spacing['4'], paddingVertical: spacing['2'] },
  sm: { minHeight: 36, paddingHorizontal: spacing['3'], paddingVertical: spacing['1'] },
};

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  testID: string;
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  /** What the press means (D32 haptic map); default none. */
  haptic?: HapticKind;
  /** Leading 18-pt icon. */
  icon?: SymbolViewProps['name'];
  /** Colour of the leading icon (website signup sparkle is amber); default the label colour. */
  iconColor?: ColorToken;
  /** Trailing 16-pt icon after the label (website arrow on signup and Send OTP buttons). */
  trailingIcon?: SymbolViewProps['name'];
  /**
   * Cross-axis placement. Default: `stretch` when fullWidth, `start` when it hugs. `center` for the hugging action of
   * a centred block (empty and error states).
   */
  align?: 'start' | 'center' | 'stretch';
  /** Overrides the button label's font-scale cap (default 1.3 from the `button` text variant). */
  maxFontSizeMultiplier?: number;
  /**
   * Button to progress: while set, the label goes and the button becomes a thin bar that fills (0..1) or sweeps
   * ('indeterminate'). Locked and busy meanwhile.
   */
  progress?: number | 'indeterminate';
  /** Turning true shows a check for a moment, then the label comes back. */
  success?: boolean;
  /** Leans toward the finger while pressed (the touch version of a magnetic button). */
  magnetic?: boolean;
  /** The idle sheen sweep. Default on for `primary`, off for every other variant; screens may turn it off. */
  sheen?: boolean;
};

export function Button({
  testID,
  label,
  variant = 'primary',
  size = 'lg',
  loading = false,
  disabled = false,
  fullWidth = true,
  align,
  haptic,
  icon,
  iconColor,
  trailingIcon,
  maxFontSizeMultiplier,
  accessibilityLabel,
  progress,
  success = false,
  magnetic = false,
  sheen = variant === 'primary',
  onLayout,
  onPress,
  onPressIn,
  onPressOut,
  ...rest
}: ButtonProps) {
  const reduceMotion = useReducedMotion();
  const focused = useScreenFocused();
  const v = VARIANTS[variant];
  const firm = variant === 'primary';

  // The check shows for a moment each time `success` turns true (state adjusted during render, React's pattern).
  const [prevSuccess, setPrevSuccess] = useState(success);
  const [checking, setChecking] = useState(false);
  if (success !== prevSuccess) {
    setPrevSuccess(success);
    setChecking(success);
  }
  useEffect(() => {
    if (!checking) return;
    const t = setTimeout(() => setChecking(false), PROGRESS.successMs);
    return () => clearTimeout(t);
  }, [checking]);

  const inProgress = progress !== undefined;
  const phase: 'idle' | 'progress' | 'success' = inProgress ? 'progress' : checking ? 'success' : 'idle';
  // With Reduce Motion the button keeps its shape and shows the loader instead of morphing into a bar.
  const morph = !reduceMotion && phase !== 'idle';
  const spinning = loading || (reduceMotion && phase === 'progress');
  const inactive = disabled || loading || phase !== 'idle';
  const mutedLook = disabled && !loading && phase === 'idle' && v.bg !== 'transparent';
  const fg: ColorToken = mutedLook ? 'mutedForeground' : v.fg;
  const percent =
    typeof progress === 'number' ? Math.round(Math.max(0, Math.min(1, progress)) * 100) : undefined;

  const solid = v.bg === 'transparent' ? colors.brand : colors[v.bg];
  const barFill =
    v.bg === 'transparent' || v.bg === 'surface' || v.bg === 'fill' ? colors.brand : colors[v.bg];

  const collapse = useSharedValue(0);
  const sweep = useSharedValue(0);
  const height = useSharedValue(0);
  const width = useSharedValue(0);
  const leanX = useSharedValue(0);
  const leanY = useSharedValue(0);
  const shine = useSharedValue(0);
  const pressed = useSharedValue(0);

  // The sheen runs only while the button can be pressed (not loading, in progress or disabled), its screen is on
  // screen and it is not a small in-row button; it sweeps SHEEN.sweeps times from then on and rests off the left edge.
  const sheenOn = sheen && !reduceMotion && !inactive && focused && size !== 'sm';
  useEffect(() => {
    if (!sheenOn) {
      cancelAnimation(shine);
      shine.set(0);
      return;
    }
    shine.set(0);
    shine.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: SHEEN.sweepMs, easing: Easing.inOut(Easing.ease) }),
          withDelay(SHEEN.periodMs - SHEEN.sweepMs, withTiming(0, { duration: 0 })),
        ),
        SHEEN.sweeps,
      ),
    );
    return () => {
      cancelAnimation(shine);
    };
  }, [sheenOn, shine]);

  useEffect(() => {
    collapse.set(
      withTiming(phase === 'progress' ? 1 : 0, {
        duration: PROGRESS.morphMs,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
      }),
    );
  }, [collapse, phase]);

  const sweeping = morph && progress === 'indeterminate';
  useEffect(() => {
    if (!sweeping) {
      cancelAnimation(sweep);
      sweep.set(0);
      return;
    }
    sweep.set(0);
    sweep.set(
      withRepeat(withTiming(1, { duration: PROGRESS.sweepMs, easing: Easing.inOut(Easing.ease) }), -1),
    );
  }, [sweep, sweeping]);

  const skinStyle = useAnimatedStyle(() => {
    const c = collapse.get();
    const inset = Math.max(0, (height.get() - PROGRESS.bar) / 2) * c;
    return {
      top: inset,
      bottom: inset,
      borderRadius: interpolate(c, [0, 1], [radius.md, PROGRESS.bar / 2]),
      backgroundColor: interpolateColor(c, [0, 1], [solid, colors.muted]),
    };
  });
  const barStyle = useAnimatedStyle(() => ({ opacity: collapse.get() }));
  const sweepStyle = useAnimatedStyle(() => {
    const w = width.get();
    return {
      transform: [{ translateX: -PROGRESS.sweepWidth * w + sweep.get() * (1 + PROGRESS.sweepWidth) * w }],
    };
  });
  const labelStyle = useAnimatedStyle(() => ({
    opacity: 1 - collapse.get(),
    transform: [{ translateX: leanX.get() }, { translateY: leanY.get() }],
  }));
  // Off the left edge at 0, off the right edge at 1, corners included (edge check 2026-12-30: a grey sliver stayed in
  // the top-right corner between sweeps); the skew keeps its angle.
  const shineStyle = useAnimatedStyle(() => {
    const w = width.get();
    const lean = SHEEN_LEAN * height.get();
    return {
      transform: [
        { translateX: interpolate(shine.get(), [0, 1], [-SHEEN.width * w - lean, w + lean]) },
        { skewX: `${SHEEN.skewDeg}deg` },
      ],
    };
  });
  const tintStyle = useAnimatedStyle(() => ({ opacity: pressed.get() }));

  const handleLayout = (e: LayoutChangeEvent) => {
    height.set(e.nativeEvent.layout.height);
    width.set(e.nativeEvent.layout.width);
    onLayout?.(e);
  };
  const handlePressIn: NonNullable<PressableProps['onPressIn']> = (e) => {
    if (firm) pressed.set(withTiming(1, { duration: motion.duration.press }));
    onPressIn?.(e);
  };
  const handlePressOut: NonNullable<PressableProps['onPressOut']> = (e) => {
    if (firm) pressed.set(withTiming(0, { duration: motion.duration.press }));
    onPressOut?.(e);
  };
  const handleMagnet = (dx: number, dy: number) => {
    const lean = (d: number) => Math.max(-MAGNET.max, Math.min(MAGNET.max, d * LABEL_LEAN));
    leanX.set(withSpring(lean(dx), MAGNET.spring));
    leanY.set(withSpring(lean(dy), MAGNET.spring));
  };

  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading || phase === 'progress' }}
      accessibilityValue={percent !== undefined ? { min: 0, max: 100, now: percent } : undefined}
      disabled={inactive}
      haptic={haptic}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onLayout={handleLayout}
      pressScale={firm ? PRESS.scale : undefined}
      pressSpring={firm ? PRESS.spring : undefined}
      magnetic={magnetic}
      onMagnet={magnetic ? handleMagnet : undefined}
      // R3 #11: sm (36) and md (44) reach the 48 touch target without growing (a caller hitSlop wins).
      hitSlop={{ top: touchSlop(SIZES[size].minHeight), bottom: touchSlop(SIZES[size].minHeight) }}
      style={[
        styles.base,
        SIZES[size],
        fullWidth ? styles.fullWidth : styles.hug,
        align && ALIGN[align],
        {
          backgroundColor: mutedLook ? colors.muted : v.bg === 'transparent' ? 'transparent' : colors[v.bg],
          ...(v.border && !mutedLook ? { borderWidth: 1, borderColor: colors[v.border] } : {}),
        },
        v.raised && !mutedLook && !morph && styles.raised,
        disabled && !loading && v.bg === 'transparent' && styles.disabledText,
        // While it morphs, the button's own box steps aside and the skin below draws it.
        morph && styles.skinned,
      ]}
      {...rest}
    >
      {morph && (
        <Animated.View testID={`${testID}.skin`} pointerEvents="none" style={[styles.skin, skinStyle]}>
          {phase === 'progress' && (
            <Animated.View testID={`${testID}.progress`} style={[StyleSheet.absoluteFill, barStyle]}>
              {progress === 'indeterminate' ? (
                <Animated.View
                  testID={`${testID}.progress.sweep`}
                  style={[styles.sweep, { backgroundColor: barFill }, sweepStyle]}
                />
              ) : (
                <View
                  testID={`${testID}.progress.fill`}
                  style={[styles.fill, { backgroundColor: barFill, width: `${percent ?? 0}%` }]}
                />
              )}
            </Animated.View>
          )}
        </Animated.View>
      )}
      {variant === 'gradient' && !mutedLook && !morph && (
        <LinearGradient
          testID={`${testID}.gradient`}
          colors={gradients.signup.colors}
          locations={gradients.signup.locations}
          // 135deg: top-left to bottom-right.
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      {firm && !mutedLook && !morph && (
        <Animated.View testID={`${testID}.pressTint`} pointerEvents="none" style={[styles.tint, tintStyle]} />
      )}
      {sheenOn && (
        <Animated.View testID={`${testID}.sheen`} pointerEvents="none" style={[styles.sheen, shineStyle]} />
      )}
      <Animated.View style={[styles.lean, labelStyle]}>
        <View
          testID={`${testID}.content`}
          style={[styles.content, (spinning || phase === 'success') && styles.invisible]}
        >
          {icon && (
            <Icon
              testID={`${testID}.icon`}
              name={icon}
              tintColor={colors[mutedLook ? fg : (iconColor ?? fg)]}
              size={18}
            />
          )}
          <AppText variant="button" color={fg} align="center" maxFontSizeMultiplier={maxFontSizeMultiplier}>
            {label}
          </AppText>
          {trailingIcon && (
            <Icon testID={`${testID}.trailingIcon`} name={trailingIcon} tintColor={colors[fg]} size={16} />
          )}
        </View>
      </Animated.View>
      {phase === 'success' && (
        <View style={styles.spinner} pointerEvents="none">
          <Icon testID={`${testID}.success`} name={CHECK} tintColor={colors[v.fg]} size={20} />
        </View>
      )}
      {spinning && (
        <View style={styles.spinner} pointerEvents="none">
          <Loader testID={`${testID}.spinner`} size="sm" color={colors[fg]} />
        </View>
      )}
    </PressableScale>
  );
}

const ALIGN = {
  start: { alignSelf: 'flex-start' },
  center: { alignSelf: 'center' },
  stretch: { alignSelf: 'stretch' },
} as const;

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // Outset shadow: drawn outside the box, so the overflow clip (gradient corners) does not cut it.
  raised: { boxShadow: shadows.soft },
  fullWidth: { alignSelf: 'stretch' },
  hug: { alignSelf: 'flex-start' },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'], flexShrink: 1 },
  // Loading keeps the width: the label stays in layout, invisible, and the spinner sits over it.
  invisible: { opacity: 0 },
  spinner: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledText: { opacity: 0.5 },
  lean: { flexShrink: 1 },
  // Progress morph: the box goes transparent and the skin (same colour) shrinks to the bar.
  skinned: { backgroundColor: 'transparent', borderWidth: 0 },
  skin: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  sweep: { position: 'absolute', top: 0, bottom: 0, left: 0, width: `${PROGRESS.sweepWidth * 100}%` },
  tint: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.primaryPressed },
  sheen: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: `${Math.round(SHEEN.width * 100)}%`,
    backgroundColor: colors.sheen,
    opacity: SHEEN.opacity,
  },
});
