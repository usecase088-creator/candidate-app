// Sign in — website auth.tsx (mode "signin"), docs/reference/SCREENS.md §1.
import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Controller, type FieldErrors, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { BrandMark } from '@/components/ui/BrandMark';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { LottieAnimation } from '@/components/ui/LottieAnimation';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import { TextInput, type TextInputRef } from '@/components/ui/TextInput';
import { useToast } from '@/components/ui/Toast';
import { authApi } from '@/features/auth/authApi';
import { AuthModeTabs } from '@/features/auth/components/AuthModeTabs';
import { FormMessage } from '@/features/auth/components/FormMessage';
import { TrustLine } from '@/features/auth/components/TrustLine';
import { loginErrorMessage, ROLE_MISMATCH_MESSAGE, signOutNotice } from '@/features/auth/messages';
import { useSession } from '@/features/auth/sessionStore';
import { hasSignInTarget, takeSignInTarget } from '@/features/auth/signInGate';
import { firstError, loginSchema, type LoginValues } from '@/features/auth/validation';
import { colors, radius, spacing } from '@/theme/tokens';

/** Website: success animation, then go in after 1.2 s (D19). */
const SUCCESS_DELAY_MS = 1200;
const FIELD_ORDER = ['email', 'password'] as const;
const SPARKLES = { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' } as const;
const CHECK = { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' } as const;
const ARROW_RIGHT = { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' } as const;
const MAIL = { ios: 'envelope', android: 'mail', web: 'mail' } as const;
const LOCK = { ios: 'lock', android: 'lock', web: 'lock' } as const;
/** Website auth.tsx card footer. */
const PROMISES = ['100% Free', 'Verified Hospitals', 'Fast Response'] as const;

export default function Login() {
  const toast = useToast();
  const signIn = useSession((s) => s.signIn);
  const reason = useSession((s) => s.signOutReason);
  const reasonMessage = useSession((s) => s.signOutMessage);
  // Website: a gated action (redirect set) changes the subtitle. Read once: the target only changes before this opens.
  const [gated] = useState(hasSignInTarget);
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const passwordRef = useRef<TextInputRef>(null);
  // R3 #15: a second tap can land before the re-render that disables Sign in: one login request at a time.
  const pending = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const { control, handleSubmit, formState } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const fail = (message: string) => {
    setFormError(message);
    toast.show(message, { variant: 'error' });
    setBusy(false);
    pending.current = false;
  };

  const onValid = async (values: LoginValues) => {
    if (pending.current) return;
    pending.current = true;
    setFormError(undefined);
    setBusy(true);
    try {
      const { token, user, refreshToken } = await authApi.login(values);
      if (user.role !== 'CANDIDATE') return fail(ROLE_MISMATCH_MESSAGE);
      toast.show('Welcome back!', { variant: 'success' });
      setSuccess(true);
      timer.current = setTimeout(() => {
        // Signing in switches the (auth) layout to Home.
        signIn(token, user, refreshToken).catch(() => {
          setSuccess(false);
          fail(loginErrorMessage(undefined));
        });
      }, SUCCESS_DELAY_MS);
    } catch (e) {
      fail(loginErrorMessage(e));
    }
  };

  const onInvalid = (errors: FieldErrors<LoginValues>) => setFormError(firstError(errors, FIELD_ORDER));
  // Called from handlers only: handleSubmit reads refs, which must not happen during render.
  const submit = () => handleSubmit(onValid, onInvalid)();
  const notice = signOutNotice(reason, reasonMessage);
  const working = busy || success;

  return (
    <Screen testID="login.screen" scroll>
      <View style={styles.page}>
        {/* Website auth.tsx mobile brand header; the app shows the real crest (client point 10). */}
        <BrandMark testID="login.brand" />
        <AuthModeTabs active="signin" />
        <View style={styles.group}>
          <AppText variant="display">Welcome back</AppText>
          <AppText color="mutedForeground">
            {gated
              ? 'Sign in to continue your application.'
              : 'Sign in to access your saved jobs and applications.'}
          </AppText>
        </View>

        {formError ? (
          <FormMessage testID="login.error" tone="error" message={formError} />
        ) : (
          <FormMessage
            testID="login.notice"
            tone={reason === 'blocked' ? 'error' : 'info'}
            message={notice}
          />
        )}

        <View style={styles.fields}>
          <Controller
            control={control}
            name="email"
            render={({ field }) => (
              <TextInput
                testID="login.email"
                label="Email"
                required
                accessibilityLabel="Email"
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="username"
                leadingIcon={MAIL}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => passwordRef.current?.focus()}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={formState.errors.email?.message}
                editable={!working}
              />
            )}
          />
          <Controller
            control={control}
            name="password"
            render={({ field }) => (
              <PasswordInput
                ref={passwordRef}
                testID="login.password"
                label="Password"
                required
                accessibilityLabel="Password"
                placeholder="••••••••"
                leadingIcon={LOCK}
                returnKeyType="done"
                onSubmitEditing={() => void submit()}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={formState.errors.password?.message}
                editable={!working}
                labelAccessory={
                  // Website: the link sits on the label row. The negative margin keeps the row at the label's height;
                  // the link's hit slop still gives it a 44-pt target.
                  <View style={styles.labelLink}>
                    <TextButton
                      testID="login.forgot"
                      label="Forgot password?"
                      onPress={() => router.push('/forgot-password')}
                    />
                  </View>
                }
              />
            )}
          />
        </View>

        <View style={styles.fields}>
          <Button
            testID="login.submit"
            label={working ? 'Please wait…' : 'Sign in'}
            haptic="medium"
            loading={busy}
            disabled={working}
            onPress={() => void submit()}
          />
          {success && <LottieAnimation testID="login.success" name="authSuccess" size={64} />}
          <View style={styles.centre}>
            <TextButton
              testID="login.browse"
              align="center"
              label="Browse jobs without signing in"
              onPress={() => {
                // Ends the "you were signed out" state, so the tabs stop sending this visitor back here.
                useSession.setState({ signOutReason: undefined, signOutMessage: undefined });
                takeSignInTarget();
                // Tabs already under the login screen: go back to them instead of stacking a second set.
                if (router.canDismiss()) router.dismissTo('/');
                else router.replace('/');
              }}
            />
          </View>
        </View>

        {/* D33: the website "New to ApronHanger?" card (auth.tsx): sparkle tile, title, text, gradient button, promises. */}
        <View style={styles.footer}>
          <Card testID="login.signupCard" style={styles.signupCard}>
            <View style={styles.sparkle}>
              <Icon name={SPARKLES} size={22} tintColor={colors.brand} />
            </View>
            {/* Website: h3 text-sm semibold, p text-xs. */}
            <AppText variant="rowTitle" accessibilityRole="header" align="center">
              New to ApronHanger?
            </AppText>
            {/* Website wording kept (login page card). */}
            <AppText variant="secondary" color="mutedForeground" align="center">
              Build your verified candidate profile and unlock one-click applications to top hospitals.
            </AppText>
            <Button
              testID="login.signup"
              label="Create an account"
              variant="gradient"
              icon={SPARKLES}
              iconColor="warning"
              trailingIcon={ARROW_RIGHT}
              onPress={() => router.replace('/signup')}
            />
            {/* Website: navy ticks, "•" between the promises, 11-pt medium muted text. */}
            <View testID="login.promises" style={styles.promises}>
              {PROMISES.map((p, i) => (
                <Fragment key={p}>
                  {i > 0 ? (
                    <AppText variant="caption" color="mutedForeground" accessible={false}>
                      •
                    </AppText>
                  ) : null}
                  <View style={styles.promise}>
                    <Icon testID={`login.promise.${i}.icon`} name={CHECK} size={14} tintColor={colors.primary} />
                    <AppText variant="caption" color="mutedForeground">
                      {p}
                    </AppText>
                  </View>
                </Fragment>
              ))}
            </View>
          </Card>
          <TrustLine testID="login.trust" />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // D32 rhythm: sections 24 apart, items inside a group 8, fields 16.
  page: { flexGrow: 1, gap: spacing['6'] },
  group: { gap: spacing['2'] },
  fields: { gap: spacing['4'] },
  labelLink: { marginVertical: -spacing['2'] },
  centre: { alignItems: 'center' },
  // Pushed to the bottom of a tall screen; on a short one it follows the form.
  footer: { marginTop: 'auto', gap: spacing['4'] },
  signupCard: { alignItems: 'stretch', gap: spacing['3'], padding: spacing['5'] },
  sparkle: {
    alignSelf: 'center',
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandSoft,
  },
  promises: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    columnGap: spacing['1'] + spacing['0.5'],
    rowGap: spacing['1'],
  },
  promise: { flexDirection: 'row', alignItems: 'center', gap: spacing['1'] },
});
