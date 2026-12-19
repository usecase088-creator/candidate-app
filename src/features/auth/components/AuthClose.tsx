import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { colors, MIN_TOUCH, radius } from '@/theme/tokens';

import { useCloseSignIn } from '../closeSignIn';

const CLOSE = { ios: 'xmark', android: 'close', web: 'close' } as const;
const ICON_SIZE = 22;

/** D36 item 6: the ✕ at the top right of the sign-in pop-up (44-pt target). */
export function AuthClose({ testID }: { testID: string }) {
  const close = useCloseSignIn();
  return (
    <View style={styles.row}>
      <PressableScale
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={close}
        style={styles.button}
      >
        <Icon name={CLOSE} size={ICON_SIZE} tintColor={colors.foreground} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'flex-end' },
  button: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: colors.fill,
  },
});
