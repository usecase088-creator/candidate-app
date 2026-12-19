import { useFonts } from 'expo-font';
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';
import * as SecureStore from 'expo-secure-store';
import { http, HttpResponse } from 'msw';
import { StyleSheet } from 'react-native';

import { resetSessionForTests, TOKEN_KEY, useSession } from '@/features/auth/sessionStore';
import { rememberSignInTarget, takeSignInTarget } from '@/features/auth/signInGate';
import { secureStorage } from '@/lib/secureStorage';
import { appRoutes } from '@/test/appRoutes';
import { loginResponse, recruiterUser } from '@/test/fixtures/auth';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { colors, fontSizes } from '@/theme/tokens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

const fake = SecureStore as typeof SecureStore & { __reset: () => void };

function mockLogin(reply: () => Response) {
  const sent: unknown[] = [];
  server.use(
    http.post(`${API}/api/auth/login`, async ({ request }) => {
      sent.push(await request.json());
      return reply();
    }),
  );
  return sent;
}

async function openLogin() {
  await renderRouter(appRoutes, { initialUrl: '/login' });
  await screen.findByTestId('login.screen');
}

async function fill(email: string, password: string) {
  await fireEvent.changeText(screen.getByTestId('login.email'), email);
  await fireEvent.changeText(screen.getByTestId('login.password'), password);
}

const submit = () => fireEvent.press(screen.getByTestId('login.submit'));
const redBox = () => screen.getByTestId('login.error');
const tint = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style).backgroundColor;

beforeEach(() => {
  fake.__reset();
  resetSessionForTests();
  takeSignInTarget();
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

describe('layout (website wording)', () => {
  it('shows the sign-in form', async () => {
    await openLogin();
    expect(screen.getByRole('header', { name: 'Welcome back' })).toBeOnTheScreen();
    expect(screen.getByText('Sign in to access your saved jobs and applications.')).toBeOnTheScreen();
    expect(screen.getByText('Email *')).toBeOnTheScreen();
    expect(screen.getByText('Password *')).toBeOnTheScreen();
    expect(screen.getByTestId('login.email').props).toMatchObject({
      placeholder: 'you@example.com',
      keyboardType: 'email-address',
      autoCapitalize: 'none',
      returnKeyType: 'next',
    });
    expect(screen.getByTestId('login.password').props.returnKeyType).toBe('done');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeOnTheScreen();
    expect(screen.getByText('New to ApronHanger?')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Create an account' })).toBeOnTheScreen();
  });

  it('D32: display hero title (D33: 26 pt), "Forgot password?" on the Password label row, one navy primary button', async () => {
    await openLogin();
    expect(
      StyleSheet.flatten(screen.getByRole('header', { name: 'Welcome back' }).props.style),
    ).toMatchObject({
      fontSize: fontSizes['3xl'].fontSize,
    });
    expect(
      within(screen.getByTestId('login.password.labelRow')).getByTestId('login.forgot'),
    ).toBeOnTheScreen();
    expect(tint('login.submit')).toBe(colors.primary);
    expect(screen.queryByTestId('login.submit.gradient')).toBeNull();
  });

  // D36 item 27 (client approved 2026-12-20): no trust strip, and "Create an account" is an app button (outline, full
  // width, 44 pt or more) under "New to ApronHanger?", not a blue web link.
  it('"New to ApronHanger?" sits over an outline "Create an account" button; no trust strip', async () => {
    await openLogin();
    const line = screen.getByTestId('login.signupLine');
    expect(within(line).getByText('New to ApronHanger?')).toBeOnTheScreen();
    const signup = within(line).getByTestId('login.signup');
    expect(signup).toHaveProp('accessibilityRole', 'button');
    expect(StyleSheet.flatten(signup.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(screen.queryByTestId('login.signup.gradient')).toBeNull();
    expect(screen.queryByTestId('login.promises')).toBeNull();
    for (const promise of ['100% Free', 'Verified Hospitals', 'Fast Response'])
      expect(screen.queryByText(promise)).toBeNull();
    expect(screen.queryByTestId('login.browse')).toBeNull();
  });

  it('has the Sign In / Create Account tabs, Sign In selected', async () => {
    await openLogin();
    expect(screen.getByTestId('auth.tab.signin').props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByTestId('auth.tab.signup'));
    expect(await screen.findByTestId('signup.screen')).toBeOnTheScreen();
  });
});

describe('validation', () => {
  it('shows each error under its field and the first one in the red box, without calling the API', async () => {
    await openLogin();
    await fill('asha@', '');
    await submit();
    expect(screen.getByTestId('login.email.error')).toHaveTextContent('Enter a valid email');
    expect(screen.getByTestId('login.password.error')).toHaveTextContent('Password is required');
    expect(redBox()).toHaveTextContent('Enter a valid email');
  });
});

describe('sign in', () => {
  it('sends the email as typed, says "Welcome back!", plays the animation, then opens Home after 1.2 s', async () => {
    const sent = mockLogin(() => HttpResponse.json(loginResponse));
    await openLogin();
    await fill('Candidate@apronhanger.test', 'Test@1234');
    await submit();

    expect(sent[0]).toEqual({ email: 'Candidate@apronhanger.test', password: 'Test@1234' });
    expect(await screen.findByTestId('toast')).toHaveTextContent('Welcome back!');
    expect(screen.getByTestId('login.success', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Please wait…' })).toBeDisabled();

    await act(async () => {
      jest.advanceTimersByTime(1200);
    });
    expect(await screen.findByTestId('home.screen')).toBeOnTheScreen();
    await expect(secureStorage.getItem(TOKEN_KEY)).resolves.toBe('test.jwt.token');
  });

  it('R3 a11y P3-3: the labels use the one red required marker and say "required"', async () => {
    await openLogin();
    expect(screen.getByTestId('login.email.required')).toHaveTextContent('*');
    expect(screen.getByTestId('login.password.required')).toHaveTextContent('*');
    expect(screen.getByTestId('login.email').props.accessibilityLabel).toBe('Email, required');
  });

  it('submits from the keyboard "done" key on the password field', async () => {
    const sent = mockLogin(() => HttpResponse.json(loginResponse));
    await openLogin();
    await fill('candidate@apronhanger.test', 'Test@1234');
    await fireEvent(screen.getByTestId('login.password'), 'submitEditing');
    await screen.findByTestId('toast');
    expect(sent).toHaveLength(1);
  });

  it('rejects a recruiter account with the website message and keeps no token', async () => {
    mockLogin(() => HttpResponse.json({ token: 'rec-token', user: recruiterUser }));
    await openLogin();
    await fill('recruiter@apronhanger.test', 'Test@1234');
    await submit();
    const message =
      'This email is registered as a recruiter account. Please sign in on the Recruiter Portal instead.';
    expect(await screen.findByTestId('login.error')).toHaveTextContent(message);
    expect(screen.getByTestId('toast')).toHaveTextContent(message);
    await expect(secureStorage.getItem(TOKEN_KEY)).resolves.toBeNull();
    expect(useSession.getState().status).toBe('signedOut');
  });

  it.each([
    [401, { error: 'Invalid email or password' }, 'Invalid email or password. Please try again.'],
    [
      403,
      { error: 'Your account has been suspended. Please contact support.' },
      'Your account has been suspended. Please contact support.',
    ],
    [
      429,
      { error: 'Too many login attempts, please try again after 15 minutes' },
      'Too many login attempts, please try again after 15 minutes',
    ],
    [500, { error: 'Login failed' }, 'Server error. Please try again in a moment.'],
  ])('HTTP %i shows "%s" in the red box and a toast', async (status, body, message) => {
    mockLogin(() => HttpResponse.json(body, { status }));
    await openLogin();
    await fill('candidate@apronhanger.test', 'wrong');
    await submit();
    expect(await screen.findByTestId('login.error')).toHaveTextContent(message);
    expect(screen.getByTestId('toast')).toHaveTextContent(message);
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('shows the network message when offline (no retry for POST)', async () => {
    let calls = 0;
    mockLogin(() => {
      calls += 1;
      return HttpResponse.error();
    });
    await openLogin();
    await fill('candidate@apronhanger.test', 'Test@1234');
    await submit();
    expect(await screen.findByTestId('login.error')).toHaveTextContent(
      'Network error. Please check your connection and try again.',
    );
    expect(calls).toBe(1);
  });
});

describe('why the user is here (D18)', () => {
  it('explains an expired session', async () => {
    await act(() => useSession.getState().signOut('expired'));
    await openLogin();
    expect(screen.getByTestId('login.notice')).toHaveTextContent(
      'Your session has expired. Please sign in again.',
    );
  });

  it('shows the backend message for a blocked account', async () => {
    await act(() => useSession.getState().signOut('blocked', 'Account not found.'));
    await openLogin();
    expect(screen.getByTestId('login.notice')).toHaveTextContent('Account not found.');
  });

  it('an expired session or a deleted account is a neutral notice, not the red error box (D32)', async () => {
    await act(() => useSession.getState().signOut('deleted'));
    await openLogin();
    expect(screen.getByTestId('login.notice')).toHaveTextContent('Your account has been deleted.');
    expect(tint('login.notice')).toBe(colors.skySoft);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a blocked account keeps the error tone', async () => {
    await act(() => useSession.getState().signOut('blocked', 'Account not found.'));
    await openLogin();
    expect(tint('login.notice')).toBe(colors.destructiveSoft);
  });

  it('says nothing after a normal sign-out', async () => {
    await act(() => useSession.getState().signOut('user'));
    await openLogin();
    expect(screen.queryByTestId('login.notice')).toBeNull();
  });
});

describe('sent here by a gated action (website auth.tsx redirect)', () => {
  it('says "Sign in to continue your application."', async () => {
    rememberSignInTarget('/job/j1');
    await openLogin();
    expect(screen.getByText('Sign in to continue your application.')).toBeOnTheScreen();
    expect(screen.queryByText('Sign in to access your saved jobs and applications.')).toBeNull();
  });
});

describe('footer', () => {
  // D36 item 27: the trust line went with the trust strip.
  it('has no trust line', async () => {
    await openLogin();
    expect(screen.queryByText('Verified credentials')).toBeNull();
    expect(screen.queryByTestId('login.trust')).toBeNull();
  });
});

describe('links', () => {
  it('Forgot password? opens the reset flow', async () => {
    await openLogin();
    await fireEvent.press(screen.getByTestId('login.forgot'));
    expect(await screen.findByTestId('forgot.screen')).toBeOnTheScreen();
  });

  it('Create an account opens signup', async () => {
    await openLogin();
    await fireEvent.press(screen.getByTestId('login.signup'));
    expect(await screen.findByTestId('signup.screen')).toBeOnTheScreen();
  });
});
