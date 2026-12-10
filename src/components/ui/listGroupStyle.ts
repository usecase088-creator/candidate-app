import { StyleSheet, type ViewStyle } from 'react-native';

import { colors, radius, shadows, spacing } from '@/theme/tokens';

export type ListGroupStyle = {
  /** The box around the rows. */
  container: ViewStyle;
  /** Whether separators honour `separatorInset`; false = full width. */
  insetSeparators: boolean;
};

/**
 * D33: the website card on every platform (white, radius 16, faint edge, card shadow), inset by the screen margin,
 * separators inset. Was D32: iOS inset grouped, Android flat; the client asked for cards with depth.
 */
export const listGroupStyle: ListGroupStyle = {
  container: {
    marginHorizontal: spacing['4'],
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    boxShadow: shadows.card,
    overflow: 'hidden',
  },
  insetSeparators: true,
};
