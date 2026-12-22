import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Stack } from 'expo-router';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { TOP_BAR_HEIGHT } from '@/features/notifications/components/TopBar';
import { colors, MIN_TOUCH, spacing } from '@/theme/tokens';

import { DrawerMenuButton } from './DrawerMenuButton';

type ScreenOptions = NonNullable<
  Exclude<ComponentProps<typeof Stack>['screenOptions'], (...args: never[]) => unknown>
>;
type HeaderRenderer = NonNullable<ScreenOptions['header']>;
export type StackHeaderProps = Parameters<HeaderRenderer>[0];

const CHEVRON = { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' } as const;
const CHEVRON_SIZE = 24;
/** The chevron is drawn 24 pt wide inside a MIN_TOUCH pressable: pull it in so the glyph sits on the 16-pt margin. */
const BACK_OVERHANG = (MIN_TOUCH - CHEVRON_SIZE) / 2;

/**
 * Header of every pushed screen (review 2026-12-19). The native stack header was ~8 dp taller than the tabs' TopBar
 * and put the title ~37 dp after the back arrow, so the two header kinds never matched. This bar is the TopBar's twin:
 * the same 52-pt row under the top inset, the same 20-pt title and hairline, the back chevron on the 16-pt margin and
 * the title ~14 dp after it. A screen's `headerRight` (the PDF viewer's share button) is drawn on the right.
 */
export function StackHeader({ back, options, route, navigation }: StackHeaderProps) {
  const insets = useSafeAreaInsets();
  const title = typeof options.title === 'string' ? options.title : route.name;
  const right = options.headerRight?.({ tintColor: colors.brand, canGoBack: Boolean(back) });
  return (
    <View testID="stack.header" style={[styles.bar, { paddingTop: insets.top }]}>
      {back ? (
        <PressableScale
          testID="stack.header.back"
          accessibilityRole="button"
          accessibilityLabel="Go back"
          pressScale={0.9}
          onPress={() => navigation.goBack()}
          style={styles.back}
        >
          <Icon name={CHEVRON} size={CHEVRON_SIZE} tintColor={colors.foreground} />
        </PressableScale>
      ) : (
        // No way back: the sidebar's hamburger instead (client 2026-12-21).
        <DrawerMenuButton />
      )}
      <AppText
        testID="stack.header.title"
        variant="title"
        accessibilityRole="header"
        numberOfLines={1}
        style={[styles.title, styles.titleAfterBack]}
      >
        {title}
      </AppText>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing['4'],
    minHeight: TOP_BAR_HEIGHT,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  back: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    marginLeft: -BACK_OVERHANG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1 },
  // 12 pt of the pressable's overhang (chevron or hamburger) + 2 pt = ~14 dp from the glyph to the title.
  titleAfterBack: { marginLeft: spacing['0.5'] },
  right: { marginLeft: spacing['2'] },
});
