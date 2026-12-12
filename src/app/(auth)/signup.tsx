// Create account — website auth.tsx (mode "signup"), docs/reference/SCREENS.md §1: details → OTP on one screen.
import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { Controller, type FieldErrors, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { isApiError } from '@/api/errors';
import { BrandMark } from '@/components/ui/BrandMark';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { LottieAnimation } from '@/components/ui/LottieAnimation';
import { OtpInput } from '@/components/ui/OtpInput';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Pill } from '@/components/ui/Pill';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import { TextInput, type TextInputRef } from '@/components/ui/TextInput';
import { useToast } from '@/components/ui/Toast';
import { authApi } from '@/features/auth/authApi';
import { AuthModeTabs } from '@/features/auth/components/AuthModeTabs';
import { FormMessage } from '@/features/auth/components/FormMessage';
import { PasswordRequirements } from '@/features/auth/components/PasswordRequirements';
import { TrustLine } from '@/features/auth/components/TrustLine';
import { loginErrorMessage } from '@/features/auth/messages';
import { useSession } from '@/features/auth/sessionStore';
import { firstError, otpError, signupSchema, type SignupValues } from '@/features/auth/validation';
import { PRIVACY_URL, TERMS_URL } from '@/lib/site';
import { spacing } from '@/theme/tokens';

const SPARKLES = { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' } as const;

const USER = { ios: 'person', android: 'person', web: 'person' } as const;
const PHONE = { ios: 'phone', android: 'phone', web: 'phone' } as const;
const MAIL = { ios: 'envelope', android: 'mail', web: 'mail' } as const;
const LOCK = { ios: 'lock', android: 'lock', web: 'lock' } as const;
const SUCCESS_DELAY_MS = 1200;
/** The website's red box shows the first error in its schema key order (lib/validations.ts authSignUpSchema). */
const FIELD_ORDER = ['email', 'password', 'name', 'mobile'] as const;
const CONSENT_ERROR = 'Please accept the Terms & Conditions and Privacy Consent to continue.';

export default function Signup() {
  const toast = useToast();
  const signIn = useSession((s) => s.signIn);
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [draft, setDraft] = useState<SignupValues>();
  const [otp, setOtp] = useState('');
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  // Website: optional, never sent to the backend.
  const [alerts, setAlerts] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const mobileRef = useRef<TextInputRef>(null);
  const emailRef = useRef<TextInputRef>(null);
  const passwordRef = useRef<TextInputRef>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // True from the moment a code is sent for checking until it fails: the 6th digit submits on its own (onComplete),
  // so a press on Verify that lands before the button re-renders as disabled must not send the code twice.
  const verifying = useRef(false);
  // R3 #15: a fast double tap on Send OTP must not send two SMS (the second can make the first code invalid).
  const sending = useRef(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  const { control, handleSubmit, formState } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', mobile: '', email: '', password: '' },
  });

  const fail = (message: string) => {
    setFormError(message);
    toast.show(message, { variant: 'error' });
    setBusy(false);
    verifying.current = false;
  };

  const sendOtp = async (values: SignupValues) => {
    if (!terms || !privacy) return setFormError(CONSENT_ERROR);
    if (sending.current) return;
    sending.current = true;
    setFormError(undefined);
    setBusy(true);
    try {
      await authApi.sendSignupOtp(values.mobile);
      setDraft(values);
      setOtp('');
      setStep('otp');
      toast.show('OTP sent to your mobile number.', { variant: 'success' });
      setBusy(false);
    } catch (e) {
      fail(loginErrorMessage(e));
    } finally {
      sending.current = false;
    }
  };

  const verifyAndRegister = async (code = otp) => {
    if (verifying.current) return;
    if (!draft) return setStep('details');
    const invalid = otpError(code);
    if (invalid) return setFormError(invalid);
    verifying.current = true;
    setFormError(undefined);
    setBusy(true);

    let signupToken: string;
    try {
      signupToken = await authApi.verifySignupOtp(draft.mobile, code);
    } catch (e) {
      // Website: the server's message or "Invalid OTP."; network as for sign-in.
      if (isApiError(e) && e.kind === 'http') return fail(e.serverMessage ?? 'Invalid OTP.');
      return fail(loginErrorMessage(e));
    }

    try {
      const { token, user, refreshToken } = await authApi.register({ ...draft, signupToken });
      toast.show('Account created!', { variant: 'success' });
      setSuccess(true);
      timer.current = setTimeout(() => {
        signIn(token, user, refreshToken).catch(() => {
          setSuccess(false);
          fail(loginErrorMessage(undefined));
        });
      }, SUCCESS_DELAY_MS);
    } catch (e) {
      fail(loginErrorMessage(e));
    }
  };

  const onInvalid = (errors: FieldErrors<SignupValues>) => setFormError(firstError(errors, FIELD_ORDER));
  // Called from handlers only: handleSubmit reads refs, which must not happen during render.
  const submitDetails = () => handleSubmit(sendOtp, onInvalid)();
  const working = busy || success;
  const errors = formState.errors;

  return (
    <Screen testID="signup.screen" scroll>
      <View style={styles.page}>
        {/* Website auth.tsx mobile brand header; the app shows the real crest (client point 10). */}
        <BrandMark testID="signup.brand" />
        <AuthModeTabs active="signup" />
        <View style={styles.group}>
          {/* Website auth.tsx: the "Candidate" pill sits beside the title; on a narrow screen it wraps under it. */}
          <View testID="signup.titleRow" style={styles.titleRow}>
            <AppText variant="display">Create your account</AppText>
            {/* Optical centre: the 32-pt display line box sits the pill ~4 pt high without the nudge. */}
            <View style={styles.roleNudge}>
              <Pill testID="signup.role" label="Candidate" tone="brand" icon={SPARKLES} />
            </View>
          </View>
          <AppText color="mutedForeground">
            Join 1.2L+ verified healthcare professionals across India.
          </AppText>
        </View>

        <FormMessage testID="signup.error" tone="error" message={formError} />

        {step === 'details' ? (
          <>
            <View style={styles.fields}>
              <Controller
                control={control}
                name="name"
                render={({ field }) => (
                  <TextInput
                    testID="signup.name"
                    label="Full name"
                    leadingIcon={USER}
                    required
                    accessibilityLabel="Full name"
                    placeholder="Dr. Aarav Mehta"
                    autoComplete="name"
                    textContentType="name"
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => mobileRef.current?.focus()}
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.name?.message}
                    editable={!working}
                  />
                )}
              />
              <Controller
                control={control}
                name="mobile"
                render={({ field }) => (
                  <TextInput
                    ref={mobileRef}
                    testID="signup.mobile"
                    label="Mobile Number"
                    leadingIcon={PHONE}
                    required
                    accessibilityLabel="Mobile number"
                    placeholder="+91 9876543210"
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => emailRef.current?.focus()}
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.mobile?.message}
                    editable={!working}
                  />
                )}
              />
              <Controller
                control={control}
                name="email"
                render={({ field }) => (
                  <TextInput
                    ref={emailRef}
                    testID="signup.email"
                    label="Email"
                    leadingIcon={MAIL}
                    required
                    accessibilityLabel="Email"
                    placeholder="you@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => passwordRef.current?.focus()}
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.email?.message}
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
                    testID="signup.password"
                    label="Password"
                    leadingIcon={LOCK}
                    required
                    accessibilityLabel="Password"
                    placeholder="Min. 8 chars, 1 upper, 1 lower, 1 special"
                    compactPlaceholder
                    isNew
                    returnKeyType="done"
                    onSubmitEditing={() => void submitDetails()}
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.password?.message}
                    editable={!working}
                  />
                )}
              />
              <PasswordRequirements testIDPrefix="signup" />
            </View>

            <View testID="signup.consent" style={styles.consent}>
              <Checkbox
                testID="signup.terms"
                card
                checked={terms}
                onChange={setTerms}
                invalid={formError === CONSENT_ERROR}
                accessibilityLabel="I have read and agree to the Terms & Conditions."
                // R3 a11y P2-11: the link inside the row cannot be focused by a screen reader: offer it as an action.
                linkAction={{
                  label: 'Open Terms & Conditions',
                  onOpen: () => void WebBrowser.openBrowserAsync(TERMS_URL),
                }}
              >
                <AppText variant="secondary" color="mutedForeground">
                  I have read and agree to the{' '}
                  <AppText
                    testID="signup.terms.link"
                    variant="secondary"
                    weight="semibold"
                    color="brand"
                    accessibilityRole="link"
                    onPress={() => void WebBrowser.openBrowserAsync(TERMS_URL)}
                  >
                    Terms & Conditions
                  </AppText>
                  .
                </AppText>
              </Checkbox>
              <Checkbox
                testID="signup.privacy"
                card
                checked={privacy}
                onChange={setPrivacy}
                invalid={formError === CONSENT_ERROR}
                accessibilityLabel="I consent to the collection, processing, storage and sharing of my personal and professional information for recruitment purposes as described in the Privacy Policy."
                linkAction={{
                  label: 'Open Privacy Policy',
                  onOpen: () => void WebBrowser.openBrowserAsync(PRIVACY_URL),
                }}
              >
                <AppText variant="secondary" color="mutedForeground">
                  I consent to the collection, processing, storage and sharing of my personal and professional
                  information for recruitment purposes as described in the{' '}
                  <AppText
                    testID="signup.privacy.link"
                    variant="secondary"
                    weight="semibold"
                    color="brand"
                    accessibilityRole="link"
                    onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)}
                  >
                    Privacy Policy
                  </AppText>
                  .
                </AppText>
              </Checkbox>
              <Checkbox
                testID="signup.alerts"
                card
                checked={alerts}
                onChange={setAlerts}
                accessibilityLabel="I would like to receive relevant job alerts, career opportunities and updates from APRONHANGER. (Optional)"
              >
                <AppText variant="secondary" color="mutedForeground">
                  I would like to receive relevant job alerts, career opportunities and updates from
                  APRONHANGER. (Optional)
                </AppText>
              </Checkbox>
            </View>

            <Button
              testID="signup.submit"
              label={busy ? 'Please wait…' : 'Send OTP'}
              variant="gradient"
              icon={busy ? undefined : SPARKLES}
              iconColor="warning"
              haptic="medium"
              loading={busy}
              disabled={working}
              onPress={() => void submitDetails()}
            />
          </>
        ) : (
          <>
            <View style={styles.group}>
              <AppText color="mutedForeground">{`Enter the OTP sent to ${draft?.mobile ?? ''}.`}</AppText>
              <TextButton
                testID="signup.edit"
                label="Edit signup details"
                onPress={() => {
                  setFormError(undefined);
                  setStep('details');
                }}
                disabled={working}
              />
            </View>
            {/* One field: the button stays inline right under it, so it is never hidden by the keyboard. */}
            <View style={styles.fields}>
              <OtpInput
                testID="signup.otp"
                label="Mobile OTP"
                required
                value={otp}
                onChangeText={setOtp}
                onComplete={(code) => void verifyAndRegister(code)}
                autoFocus
              />
              <Button
                testID="signup.submit"
                label={working ? 'Please wait…' : 'Verify & create account'}
                variant="gradient"
                haptic="medium"
                loading={busy}
                disabled={working}
                onPress={() => void verifyAndRegister()}
              />
              {success && <LottieAnimation testID="signup.success" name="authSuccess" size={64} />}
            </View>
          </>
        )}

        <View style={styles.footer}>
          {/* Website: "Already have an account?" in a white card (rounded-xl border bg-surface shadow-soft). */}
          <Card testID="signup.signinCard" style={styles.footerLine}>
            <AppText color="mutedForeground" align="center">
              Already have an account?
            </AppText>
            <TextButton
              testID="signup.signin"
              label="Sign in here"
              disabled={working}
              onPress={() => router.replace('/login')}
            />
          </Card>
          <TrustLine testID="signup.trust" />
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
  // Pushed to the bottom of a tall screen; on a short one it follows the form (same as sign-in).
  footer: { marginTop: 'auto', gap: spacing['4'] },
  roleNudge: { paddingTop: spacing['1'] },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing['2'],
    rowGap: spacing['1'],
  },
  consent: { gap: spacing['3'] },
  footerLine: {
    paddingVertical: spacing['3'],
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: spacing['1'],
  },
});
