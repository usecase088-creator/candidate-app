import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, type ViewStyle } from 'react-native';

import { glass, radius, shadows } from '@/theme/tokens';

/** Shared look of GlassView on every platform; the fill differs (iOS draws a real blur under a lighter fill). */
export const glassBase = StyleSheet.create({
  view: {
    overflow: 'hidden',
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: glass.border,
    boxShadow: shadows.soft,
  },
}).view;

export type GlassViewProps = {
  testID: string;
  children?: ReactNode;
  /** `dark` = glass on navy (CV header, dark bands). */
  tone?: 'light' | 'dark';
  style?: StyleProp<ViewStyle>;
};
