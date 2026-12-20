// What the Applications and Profile tabs show a signed-out visitor (website: those pages send a guest to sign-in).
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { spacing } from '@/theme/tokens';

import { goToSignIn, goToSignUp } from '../signInGate';

type Props = {
  /** `applications.signin`, `profile.signin`: the button is `{testID}.button`. */
  testID: string;
  title: string;
  /** Where to go after signing in. */
  heading: string;
  /** Shown under the prompt (the guest Profile tab's More list); the screen then scrolls. */
  children?: ReactNode;
};

export function SignInPrompt({ testID, title, heading, children }: Props) {
  return (
    <Screen testID={testID} edges={[]} scroll={children != null} padded={children == null}>
      <View style={[styles.stack, children != null && styles.inset]}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        <AppText color="mutedForeground">Sign in to access your saved jobs and applications.</AppText>
        <Button
          testID={`${testID}.button`}
          label="Sign in"
          accessibilityLabel="Sign in"
          onPress={() => goToSignIn(heading)}
        />
        <Button
          testID={`${testID}.signup`}
          label="Create account"
          accessibilityLabel="Create account"
          variant="outline"
          onPress={() => goToSignUp(heading)}
        />
      </View>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing['4'] },
  inset: { padding: spacing['4'], paddingBottom: spacing['2'] },
});
