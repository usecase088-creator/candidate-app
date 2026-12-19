import { useFonts } from 'expo-font';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { http, HttpResponse } from 'msw';
import { StyleSheet } from 'react-native';

import { resetSessionForTests, TOKEN_KEY } from '@/features/auth/sessionStore';
import { secureStorage } from '@/lib/secureStorage';
import { appRoutes } from '@/test/appRoutes';
import { candidateUser } from '@/test/fixtures/auth';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { colors, fontSizes } from '@/theme/tokens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(() => Promise.resolve()) }));

const fake = SecureStore as typeof SecureStore & { __reset: () => void };

function mockPost(path: string, reply: () => Response) {
  const sent: unknown[] = [];
  server.use(
    http.post(`${API}${path}`, async ({ request }) => {
      sent.push(await request.json());
      return reply();
    }),
  );
  return sent;
}

const draft = {
  name: 'Asha Rao',
  mobile: '9000000002',
  email: 'asha@apronhanger.test',
  password: 'Secret@123',
};

async function openSignup() {
  await renderRouter(appRoutes, { initialUrl: '/signup' });
  await screen.findByTestId('signup.screen');
}

async function fillDetails(values: Partial<typeof draft> = {}) {
  const v = { ...draft, ...values };
  await fireEvent.changeText(screen.getByTestId('signup.name'), v.name);
  await fireEvent.changeText(screen.getByTestId('signup.mobile'), v.mobile);
  await fireEvent.changeText(screen.getByTestId('signup.email'), v.email);
  await fireEvent.changeText(screen.getByTestId('signup.password'), v.password);
}

async function accept() {
  await fireEvent.press(screen.getByTestId('signup.terms'));
  await fireEvent.press(screen.getByTestId('signup.privacy'));
}

const submit = () => fireEvent.press(screen.getByTestId('signup.submit'));

async function reachOtpStep() {
  mockPost('/api/auth/signup/send-otp', () =>
    HttpResponse.json({ message: 'If this number is eligible for signup, an OTP has been sent.' }),
  );
  await openSignup();
  await fillDetails();
  await accept();
  await submit();
  await screen.findByTestId('signup.otp');
}

beforeEach(() => {
  fake.__reset();
  resetSessionForTests();
  jest.clearAllMocks();
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

describe('details step', () => {
  it('shows the website form, requirements and consent boxes', async () => {
    await openSignup();
    expect(screen.getByRole('header', { name: 'Create your account' })).toBeOnTheScreen();
    expect(screen.getByText('Candidate')).toBeOnTheScreen();
    expect(screen.getByText('Join 1.2L+ verified healthcare professionals across India.')).toBeOnTheScreen();
    for (const label of ['Full name *', 'Mobile Number *', 'Email *', 'Password *']) {
      expect(screen.getByText(label)).toBeOnTheScreen();
    }
    expect(screen.getByTestId('signup.mobile').props).toMatchObject({
      placeholder: '10-digit mobile number',
      keyboardType: 'phone-pad',
    });
    expect(screen.getByText('At least one special character (e.g. @, #, $, etc.)')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Send OTP' })).toBeOnTheScreen();
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    expect(screen.getByTestId('auth.tab.signup').props.accessibilityState).toMatchObject({ selected: true });
  });

  // Client review D35 (g02/g04/g06): one primary button style on every auth screen (navy, no gradient or sparkle).
  it('title with the "Candidate" pill beside it; Send OTP is the one navy primary button', async () => {
    await openSignup();
    expect(
      StyleSheet.flatten(screen.getByRole('header', { name: 'Create your account' }).props.style),
    ).toMatchObject({ fontSize: fontSizes['3xl'].fontSize });
    // Website auth.tsx: the pill sits on the title row (wraps under it on a narrow screen).
    const titleRow = screen.getByTestId('signup.titleRow');
    expect(StyleSheet.flatten(titleRow.props.style)).toMatchObject({
      flexDirection: 'row',
      flexWrap: 'wrap',
    });
    expect(within(titleRow).getByTestId('signup.role')).toHaveTextContent('Candidate');
    expect(within(titleRow).getByRole('header', { name: 'Create your account' })).toBeOnTheScreen();
    expect(screen.queryByTestId('signup.submit.gradient')).toBeNull();
    expect(screen.queryByTestId('signup.submit.icon')).toBeNull();
    expect(StyleSheet.flatten(screen.getByTestId('signup.submit').props.style).backgroundColor).toBe(colors.primary);
  });

  // Client review D35 (g06): plain checkbox rows, no bordered card each; brand casing "ApronHanger".
  it('each consent is a plain checkbox row, and the brand reads "ApronHanger"', async () => {
    await openSignup();
    for (const id of ['signup.terms', 'signup.privacy', 'signup.alerts']) {
      expect(StyleSheet.flatten(screen.getByTestId(id).props.style).borderWidth).toBeUndefined();
    }
    expect(screen.getByText(/updates from ApronHanger\. \(Optional\)/)).toBeOnTheScreen();
    expect(screen.queryByText(/APRONHANGER/)).toBeNull();
  });

  it('"Already have an account? Sign in here" is a plain line, not a card', async () => {
    await openSignup();
    const line = screen.getByTestId('signup.signinLine');
    expect(within(line).getByText('Already have an account?')).toBeOnTheScreen();
    expect(within(line).getByTestId('signup.signin')).toBeOnTheScreen();
    expect(StyleSheet.flatten(line.props.style).boxShadow).toBeUndefined();
    expect(screen.queryByTestId('signup.signinCard')).toBeNull();
  });

  // Client review D35 (g05): the rules are live check rows that turn green as each is met.
  it('the password rules tick green as they are met', async () => {
    await openSignup();
    expect(screen.getByTestId('signup.requirement.0.icon')).toHaveProp('tintColor', colors.mutedForeground);
    await fireEvent.changeText(screen.getByTestId('signup.password'), 'abcdefgh');
    expect(screen.getByTestId('signup.requirement.0.icon')).toHaveProp('tintColor', colors.successText);
    expect(screen.getByTestId('signup.requirement.0')).toHaveProp('accessibilityLabel', 'At least 8 characters long, met');
    expect(screen.getByTestId('signup.requirement.1.icon')).toHaveProp('tintColor', colors.mutedForeground);
    expect(screen.getByTestId('signup.requirement.2.icon')).toHaveProp('tintColor', colors.successText);
  });

  it('validates with the website rules; the red box shows the first error in website order (email first)', async () => {
    await openSignup();
    await fillDetails({ name: 'A', mobile: '123', email: 'bad', password: 'weak' });
    await submit();
    expect(screen.getByTestId('signup.name.error')).toHaveTextContent('Name must be at least 2 characters');
    expect(screen.getByTestId('signup.mobile.error')).toHaveTextContent(
      'Enter a valid 10-digit phone number',
    );
    expect(screen.getByTestId('signup.password.error')).toHaveTextContent(
      'Password must be at least 8 characters',
    );
    expect(screen.getByTestId('signup.error')).toHaveTextContent('Enter a valid email');
  });

  it('website key order (email, password, name, mobile): with a valid email the password error comes first', async () => {
    await openSignup();
    await fillDetails({ name: 'A', mobile: '123', email: 'a@b.co', password: 'weak' });
    await submit();
    expect(screen.getByTestId('signup.error')).toHaveTextContent('Password must be at least 8 characters');
  });

  // D36 item 27: an app button (outline, 44 pt or more), no trust line.
  it('"Already have an account?" sits over an outline "Sign in" button that opens sign-in; no trust line', async () => {
    await openSignup();
    expect(screen.getByText('Already have an account?')).toBeOnTheScreen();
    expect(screen.queryByText('Verified credentials')).toBeNull();
    const signin = screen.getByTestId('signup.signin');
    expect(StyleSheet.flatten(signin.props.style).minHeight).toBeGreaterThanOrEqual(44);
    await fireEvent.press(signin);
    expect(await screen.findByTestId('login.screen')).toBeOnTheScreen();
  });

  it('needs Terms and Privacy consent (job alerts are optional)', async () => {
    await openSignup();
    await fillDetails();
    await fireEvent.press(screen.getByTestId('signup.terms'));
    await submit();
    expect(screen.getByTestId('signup.error')).toHaveTextContent(
      'Please accept the Terms & Conditions and Privacy Consent to continue.',
    );
  });

  it('R3 a11y P2-11: screen readers can open the Terms and the Privacy Policy from their checkboxes', async () => {
    await openSignup();
    const terms = screen.getByTestId('signup.terms');
    expect(terms.props.accessibilityActions).toEqual(
      expect.arrayContaining([{ name: 'openLink', label: 'Open Terms & Conditions' }]),
    );
    await fireEvent(terms, 'accessibilityAction', { nativeEvent: { actionName: 'openLink' } });
    await fireEvent(screen.getByTestId('signup.privacy'), 'accessibilityAction', {
      nativeEvent: { actionName: 'openLink' },
    });
    expect(WebBrowser.openBrowserAsync).toHaveBeenNthCalledWith(
      1,
      'https://apronhanger.work/APRONHANGER_Work_Terms_and_Conditions.pdf',
    );
    expect(jest.mocked(WebBrowser.openBrowserAsync).mock.calls[1]?.[0]).toMatch(/Privacy/i);
    // The default action still ticks the box.
    expect(terms.props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent(terms, 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
    expect(screen.getByTestId('signup.terms').props.accessibilityState).toMatchObject({ checked: true });
    jest.mocked(WebBrowser.openBrowserAsync).mockClear();
  });

  it('opens the Terms and the Privacy Policy on the website', async () => {
    await openSignup();
    await fireEvent.press(screen.getByTestId('signup.terms.link'));
    await fireEvent.press(screen.getByTestId('signup.privacy.link'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenNthCalledWith(
      1,
      'https://apronhanger.work/APRONHANGER_Work_Terms_and_Conditions.pdf',
    );
    expect(WebBrowser.openBrowserAsync).toHaveBeenNthCalledWith(
      2,
      'https://apronhanger.work/privacy-policy.html',
    );
  });

  it('sends the OTP to the mobile exactly as typed and moves to the OTP step', async () => {
    const sent = mockPost('/api/auth/signup/send-otp', () =>
      HttpResponse.json({ message: 'If this number is eligible for signup, an OTP has been sent.' }),
    );
    await openSignup();
    await fillDetails({ mobile: '+91 90000 00002' });
    await accept();
    await submit();
    expect(await screen.findByTestId('toast')).toHaveTextContent('OTP sent to your mobile number.');
    expect(sent[0]).toEqual({ mobile: '+91 90000 00002', role: 'CANDIDATE' });
    expect(screen.getByText('Enter the OTP sent to +91 90000 00002.')).toBeOnTheScreen();
    expect(screen.getByText('Mobile OTP *')).toBeOnTheScreen();
  });

  it('shows send-OTP errors in the red box and a toast (e.g. rate limit)', async () => {
    mockPost('/api/auth/signup/send-otp', () =>
      HttpResponse.json(
        { error: 'Too many OTP requests, please try again after 15 minutes' },
        { status: 429 },
      ),
    );
    await openSignup();
    await fillDetails();
    await accept();
    await submit();
    const message = 'Too many OTP requests, please try again after 15 minutes';
    expect(await screen.findByTestId('signup.error')).toHaveTextContent(message);
    expect(screen.getByTestId('toast')).toHaveTextContent(message);
  });
});

describe('OTP step', () => {
  it('"Edit signup details" goes back with the values kept (D17)', async () => {
    await reachOtpStep();
    await fireEvent.press(screen.getByTestId('signup.edit'));
    expect(screen.getByTestId('signup.name').props.value).toBe('Asha Rao');
    expect(screen.getByTestId('signup.email').props.value).toBe('asha@apronhanger.test');
    expect(screen.getByTestId('signup.terms')).toBeChecked();
  });

  it('needs 6 digits', async () => {
    await reachOtpStep();
    await fireEvent.changeText(screen.getByTestId('signup.otp'), '123');
    await submit();
    expect(screen.getByTestId('signup.error')).toHaveTextContent('Please enter a valid 6-digit OTP.');
  });

  it('shows a wrong OTP with the backend message', async () => {
    await reachOtpStep();
    mockPost('/api/auth/signup/verify-otp', () =>
      HttpResponse.json({ error: 'Invalid or expired OTP' }, { status: 400 }),
    );
    await fireEvent.changeText(screen.getByTestId('signup.otp'), '000000');
    await submit();
    expect(await screen.findByTestId('signup.error')).toHaveTextContent('Invalid or expired OTP');
  });

  it('verifies, registers with the draft, says "Account created!", then opens Home after 1.2 s', async () => {
    await reachOtpStep();
    const verify = mockPost('/api/auth/signup/verify-otp', () =>
      HttpResponse.json({ message: 'OTP verified', signup_token: 'sig-tok' }),
    );
    const register = mockPost('/api/auth/register', () =>
      HttpResponse.json({ token: 'new-token', user: candidateUser }, { status: 201 }),
    );
    await fireEvent.changeText(screen.getByTestId('signup.otp'), '123456');
    await submit();

    expect(await screen.findByText('Account created!')).toBeOnTheScreen();
    expect(verify[0]).toEqual({ mobile: '9000000002', otp: '123456', role: 'CANDIDATE' });
    expect(register[0]).toEqual({ ...draft, role: 'CANDIDATE', signup_token: 'sig-tok' });
    expect(screen.getByTestId('signup.success', { includeHiddenElements: true })).toBeOnTheScreen();

    await act(async () => {
      jest.advanceTimersByTime(1200);
    });
    expect(await screen.findByTestId('home.screen')).toBeOnTheScreen();
    await expect(secureStorage.getItem(TOKEN_KEY)).resolves.toBe('new-token');
  });

  it('typing the 6th digit verifies on its own, once, even if Verify is pressed as well', async () => {
    await reachOtpStep();
    const verify = mockPost('/api/auth/signup/verify-otp', () =>
      HttpResponse.json({ message: 'OTP verified', signup_token: 'sig-tok' }),
    );
    const register = mockPost('/api/auth/register', () =>
      HttpResponse.json({ token: 'new-token', user: candidateUser }, { status: 201 }),
    );
    await fireEvent.changeText(screen.getByTestId('signup.otp'), '123456');
    // No press yet: the 6th digit alone sends the code.
    await waitFor(() => expect(verify).toHaveLength(1));
    await submit();
    expect(await screen.findByText('Account created!')).toBeOnTheScreen();
    expect(verify).toHaveLength(1);
    expect(register).toHaveLength(1);
  });

  it('shows register errors with the website mapping (409 email taken)', async () => {
    await reachOtpStep();
    mockPost('/api/auth/signup/verify-otp', () =>
      HttpResponse.json({ message: 'OTP verified', signup_token: 't' }),
    );
    mockPost('/api/auth/register', () =>
      HttpResponse.json({ error: 'Email is already registered' }, { status: 409 }),
    );
    await fireEvent.changeText(screen.getByTestId('signup.otp'), '123456');
    await submit();
    expect(await screen.findByTestId('signup.error')).toHaveTextContent('Email is already registered');
  });
});
