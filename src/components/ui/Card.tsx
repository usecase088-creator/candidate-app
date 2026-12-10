import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { PressableScale } from './PressableScale';

export type CardProps = {
  testID: string;
  children: ReactNode;
  /** With onPress the whole card is one button (scale + ripple feedback); give it an accessibilityLabel. */
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Default 16 inside; `none` for cards that lay out their own edges (images, lists). */
  padding?: 'default' | 'none';
  style?: StyleProp<ViewStyle>;
};

/**
 * D33: the website's card (white, 16 rounded, faint edge, soft shadow). Separate cards with a gap between them,
 * never one long sheet with hairlines (the client: "no spacing between two job openings", "cards have no depth").
 */
export function Card({ testID, children, onPress, accessibilityLabel, padding = 'default', style }: CardProps) {
  const cardStyle = [styles.card, padding === 'default' && styles.padded, style];
  if (onPress) {
    return (
      <PressableScale
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        pressScale={0.98}
        onPress={onPress}
        style={cardStyle}
      >
        {children}
      </PressableScale>
    );
  }
  return (
    <View testID={testID} style={cardStyle}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    boxShadow: shadows.card,
  },
  padded: { padding: spacing['4'] },
});
