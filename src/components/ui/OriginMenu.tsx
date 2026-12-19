// Client UI round (Dec 2026, "origin-aware menu", transitions.dev "Menu dropdown"): a small menu that grows out of
// the button that opened it. Open: scale 0.9 -> 1 + fade, 250 ms smooth-out, transform origin at the trigger's
// corner; close: 150 ms back toward it, then `onClose`. A tap outside or Android back closes it. Reduce Motion: no
// scale, shown and hidden at once. The parent mounts it while open and passes the trigger's window box
// (`measureInWindow`).
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { PressableScale } from './PressableScale';
import { AppText } from './Text';

export type MenuAnchor = { x: number; y: number; width: number; height: number };
export type MenuItem = { key: string; label: string; onPress: () => void; destructive?: boolean };

const GAP = 4;
const MENU_WIDTH = 220;
const ITEM_HEIGHT = 48;
const OPEN_MS = 250;
const CLOSE_MS = 150;
/** transitions.dev "smooth-out". */
const SMOOTH_OUT = Easing.bezier(0.16, 1, 0.3, 1);

type Placement = { top: number; left?: number; right?: number; origin: string };

/** Under the trigger (above it when there is no room), aligned to the trigger's nearer edge; grows from that corner. */
export function menuPlacement(
  anchor: MenuAnchor,
  width: number,
  height: number,
  window: { width: number; height: number },
): Placement {
  const below = anchor.y + anchor.height + GAP + height <= window.height - spacing['4'];
  const top = below ? anchor.y + anchor.height + GAP : anchor.y - GAP - height;
  const onRight = anchor.x + anchor.width / 2 > window.width / 2;
  const vertical = below ? 'top' : 'bottom';
  if (onRight) {
    return {
      top,
      right: Math.max(spacing['2'], window.width - (anchor.x + anchor.width)),
      origin: `${vertical} right`,
    };
  }
  return {
    top,
    left: Math.max(spacing['2'], Math.min(anchor.x, window.width - width - spacing['2'])),
    origin: `${vertical} left`,
  };
}

type Props = {
  testID: string;
  anchor: MenuAnchor;
  items: MenuItem[];
  onClose: () => void;
  /** A short grey note under the items (e.g. the photo rules). */
  footnote?: string;
};
const FOOTNOTE_HEIGHT = 36;

export function OriginMenu({ testID, anchor, items, onClose, footnote }: Props) {
  const reduceMotion = useReducedMotion();
  const window = useWindowDimensions();
  const shown = useSharedValue(0);
  const [closing, setClosing] = useState(false);
  const place = menuPlacement(anchor, MENU_WIDTH, items.length * ITEM_HEIGHT + spacing['2'] + (footnote ? FOOTNOTE_HEIGHT : 0), window);

  useEffect(() => {
    shown.set(reduceMotion ? 1 : withTiming(1, { duration: OPEN_MS, easing: SMOOTH_OUT }));
  }, [reduceMotion, shown]);

  const close = (after?: () => void) => {
    if (closing) return;
    setClosing(true);
    const done = () => {
      onClose();
      after?.();
    };
    if (reduceMotion) {
      shown.set(0);
      done();
      return;
    }
    shown.set(
      withTiming(0, { duration: CLOSE_MS, easing: Easing.in(Easing.quad) }, (finished) => {
        if (finished) runOnJS(done)();
      }),
    );
  };

  const panelStyle = useAnimatedStyle(() => {
    const t = shown.get();
    return { opacity: t, transform: [{ scale: reduceMotion ? 1 : 0.9 + 0.1 * t }] };
  });

  return (
    <Modal transparent animationType="none" visible onRequestClose={() => close()} statusBarTranslucent>
      <Pressable
        testID={`${testID}.backdrop`}
        style={StyleSheet.absoluteFill}
        onPress={() => close()}
        accessibilityRole="button"
        accessibilityLabel="Close the menu"
      />
      <Animated.View
        testID={`${testID}.panel`}
        accessibilityRole="menu"
        onAccessibilityEscape={() => close()}
        style={[
          styles.panel,
          place.right !== undefined
            ? { top: place.top, right: place.right, transformOrigin: place.origin }
            : { top: place.top, left: place.left ?? 0, transformOrigin: place.origin },
          panelStyle,
        ]}
      >
        {items.map((item, i) => (
          <View key={item.key}>
            {i > 0 ? <View style={styles.line} /> : null}
            <PressableScale
              testID={`${testID}.item.${item.key}`}
              accessibilityRole="menuitem"
              accessibilityLabel={item.label}
              haptic="selection"
              pressScale={0.98}
              onPress={() => close(item.onPress)}
              style={styles.item}
            >
              <AppText variant="body" weight="medium" color={item.destructive ? 'errorText' : 'foreground'}>
                {item.label}
              </AppText>
            </PressableScale>
          </View>
        ))}
        {footnote ? (
          <AppText testID={`${testID}.footnote`} variant="caption" color="mutedForeground" style={styles.footnote}>
            {footnote}
          </AppText>
        ) : null}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    width: MENU_WIDTH,
    paddingVertical: spacing['1'],
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    boxShadow: shadows.pop,
  },
  item: { minHeight: ITEM_HEIGHT, justifyContent: 'center', paddingHorizontal: spacing['4'] },
  footnote: {
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['2'],
    paddingBottom: spacing['1'],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  line: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.separator,
    marginHorizontal: spacing['4'],
  },
});
