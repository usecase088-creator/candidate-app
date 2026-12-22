import { StyleSheet } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { colors, MIN_TOUCH } from '@/theme/tokens';

import { useDrawerStore } from './drawerStore';

const MENU = { ios: 'line.3.horizontal', android: 'menu', web: 'menu' } as const;
const GLYPH = 24;
/** The glyph is drawn 24 pt wide inside a MIN_TOUCH pressable: pull it in so it sits on the 16-pt margin. */
const OVERHANG = (MIN_TOUCH - GLYPH) / 2;

/**
 * The hamburger at the left of the TopBar and of a StackHeader without a back chevron (client 2026-12-21: a sidebar
 * reachable from every page). One testID everywhere, so Maestro can open the drawer from any screen.
 */
export function DrawerMenuButton() {
  const openDrawer = useDrawerStore((s) => s.openDrawer);
  return (
    <PressableScale
      testID="drawer.open"
      accessibilityRole="button"
      accessibilityLabel="Menu"
      pressScale={0.9}
      onPress={openDrawer}
      style={styles.button}
    >
      <Icon name={MENU} size={GLYPH} tintColor={colors.foreground} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    marginLeft: -OVERHANG,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
