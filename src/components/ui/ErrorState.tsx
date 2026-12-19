import type { SymbolViewProps } from 'expo-symbols';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { colors, motion } from '@/theme/tokens';

import { Button } from './Button';
import { stateStyles as styles } from './EmptyState';
import { Icon } from './Icon';
import { AppText } from './Text';

export type ErrorStateProps = {
  testID: string;
  message: string;
  /** Website default: "Something went wrong". */
  title?: string;
  onRetry?: () => void;
  retrying?: boolean;
  /** 28-pt icon in the destructiveSoft circle. Default: a warning triangle. Offline callers pass their own. */
  icon?: SymbolViewProps['name'];
};

const DEFAULT_ICON: SymbolViewProps['name'] = {
  ios: 'exclamationmark.triangle',
  android: 'warning',
  web: 'warning',
};
const ICON_SIZE = 28;

/** Website error screen: "Something went wrong" + message + "Try Again" (SCREENS.md, root layout). D32 look. */
export function ErrorState({
  testID,
  message,
  title = 'Something went wrong',
  onRetry,
  retrying,
  icon = DEFAULT_ICON,
}: ErrorStateProps) {
  // The circle settles in with a small spring (0.9 to 1); with Reduce Motion it is simply there.
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(reduceMotion ? 1 : 0.9);
  useEffect(() => {
    if (!reduceMotion) scale.set(withSpring(1, motion.spring));
  }, [reduceMotion, scale]);
  const circleStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <View testID={testID} style={styles.container}>
      <Animated.View
        testID={`${testID}.iconCircle`}
        style={[styles.circle, { backgroundColor: colors.destructiveSoft }, circleStyle]}
      >
        <Icon testID={`${testID}.icon`} name={icon} size={ICON_SIZE} tintColor={colors.errorText} />
      </Animated.View>
      <AppText variant="heading" align="center">
        {title}
      </AppText>
      <AppText color="mutedForeground" align="center" style={styles.message}>
        {message}
      </AppText>
      {onRetry && (
        <Button
          testID={`${testID}.retry`}
          label="Try Again"
          variant="secondary"
          size="md"
          fullWidth={false}
          align="center"
          loading={retrying}
          onPress={onRetry}
        />
      )}
    </View>
  );
}
