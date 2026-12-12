import type { SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { type ColorToken, colors, radius, spacing } from '@/theme/tokens';

import { Icon } from './Icon';
import { AppText } from './Text';

export type PillTone = 'neutral' | 'applied' | 'info' | 'indigo' | 'success' | 'warning' | 'error' | 'brand';

/** D32: each tone is a soft fill + an AA text colour from tokens. Exported so rows and panels can reuse the pairs. */
// Client review round 3: plus the website's thin tone border (tone-500 at 30%, `border` in lib/applicationStatus.ts).
export const pillTones: Record<PillTone, { bg: ColorToken; fg: ColorToken; edge: ColorToken }> = {
  neutral: { bg: 'muted', fg: 'mutedForeground', edge: 'border' },
  // Website "Applied": bg-muted with dark text and border-border.
  applied: { bg: 'muted', fg: 'foreground', edge: 'border' },
  info: { bg: 'skySoft', fg: 'skyText', edge: 'skyEdge' },
  // Website interview stages: indigo-500/15 + indigo-700 (7:1).
  indigo: { bg: 'indigoSoft', fg: 'indigoText', edge: 'indigoEdge' },
  success: { bg: 'successSoft', fg: 'successText', edge: 'emeraldEdge' },
  warning: { bg: 'amberSoft', fg: 'amberText', edge: 'amberEdge' },
  error: { bg: 'destructiveSoft', fg: 'errorText', edge: 'destructiveEdge' },
  // R3 a11y P2-2: text on brandSoft needs brandText (brand is 4.31:1 there).
  brand: { bg: 'brandSoft', fg: 'brandText', edge: 'brandEdge' },
};

export type PillProps = {
  testID: string;
  label: string;
  tone: PillTone;
  /** Optional 12-pt leading icon, drawn in the tone's text colour. */
  icon?: SymbolViewProps['name'];
  /** Lines up digits (match %, counts). */
  tabular?: boolean;
};

const ICON_SIZE = 12;

/** 22-pt status pill (application status, verified, match %). Not pressable; reads as text. */
export function Pill({ testID, label, tone, icon, tabular }: PillProps) {
  const { bg, fg, edge } = pillTones[tone];
  return (
    <View
      testID={testID}
      accessibilityRole="text"
      accessibilityLabel={label}
      style={[styles.pill, { backgroundColor: colors[bg], borderColor: colors[edge] }]}
    >
      {icon ? <Icon testID={`${testID}.icon`} name={icon} size={ICON_SIZE} tintColor={colors[fg]} /> : null}
      <AppText
        testID={`${testID}.label`}
        variant="caption"
        weight="semibold"
        color={fg}
        tabular={tabular}
        numberOfLines={1}
      >
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing['1'],
    minHeight: 22,
    paddingHorizontal: spacing['2'],
    borderRadius: radius.full,
    borderWidth: 1,
  },
});
