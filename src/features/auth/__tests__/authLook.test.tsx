// Client review 2026-12-12 (phone screenshots g02-g06): brand on every auth screen, website text sizes, field icons.
import { useFonts } from 'expo-font';
import { renderRouter, screen, within } from 'expo-router/testing-library';
import * as SecureStore from 'expo-secure-store';
import { StyleSheet } from 'react-native';

import { resetSessionForTests } from '@/features/auth/sessionStore';
import { appRoutes } from '@/test/appRoutes';
import { colors, fontSizes } from '@/theme/tokens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

const fake = SecureStore as typeof SecureStore & { __reset: () => void };
const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

async function open(url: string, screenId: string) {
  await renderRouter(appRoutes, { initialUrl: url });
  await screen.findByTestId(screenId);
}

beforeEach(() => {
  fake.__reset();
  resetSessionForTests();
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

describe('brand header (client point 10; website auth.tsx mobile brand header)', () => {
  it.each([
    ['/login', 'login'],
    ['/signup', 'signup'],
    ['/forgot-password', 'forgot'],
  ])('%s shows the ApronHanger crest and name at the top', async (url, id) => {
    await open(url, `${id}.screen`);
    expect(screen.getByTestId(`${id}.brand`)).toHaveProp('accessibilityLabel', 'ApronHanger');
    expect(screen.getByTestId(`${id}.brand.logo`)).toBeOnTheScreen();
  });
});

describe('website text sizes', () => {
  it('mode tabs use the small 12-pt website label', async () => {
    await open('/login', 'login.screen');
    expect(flat(within(screen.getByTestId('auth.tabs')).getByText('Sign in').props.style)).toMatchObject({ fontSize: fontSizes.sm.fontSize });
    expect(flat(within(screen.getByTestId('auth.tabs')).getByText('Create account').props.style)).toMatchObject({ fontSize: fontSizes.sm.fontSize });
  });

  // Client review D35 (g03): the long pitch is gone. Review of 6b83470 (UX 8): so is the "New to ApronHanger?" line and
  // its button, because the "Create account" tab already offers sign-up.
  it('no sign-up card, line or second button under the form (the tab offers sign-up)', async () => {
    await open('/login', 'login.screen');
    expect(screen.queryByText('New to ApronHanger?')).toBeNull();
    expect(screen.queryByText(/Build your verified candidate profile/)).toBeNull();
  });

  // D36 item 6: the ✕ replaces "Browse jobs without signing in"; it sits at the top right, a 48-pt round target.
  it('the ✕ sits at the top right of the sign-in screen, above the brand', async () => {
    await open('/login', 'login.screen');
    const close = screen.getByTestId('login.close');
    expect(flat(close.props.style)).toMatchObject({ width: 48, height: 48 });
    expect(screen.queryByTestId('login.browse')).toBeNull();
  });

  it('consent text is 12-pt muted (website text-xs text-muted-foreground) with a smaller box', async () => {
    await open('/signup', 'signup.screen');
    const text = screen.getByText(/I would like to receive relevant job alerts/);
    expect(flat(text.props.style)).toMatchObject({
      fontSize: fontSizes.sm.fontSize,
      color: colors.mutedForeground,
    });
    expect(flat(screen.getByTestId('signup.alerts.box').props.style).width).toBeLessThanOrEqual(20);
  });
});

describe('field icons (website: User, Phone, Mail, Lock inside the inputs)', () => {
  it.each([
    ['/login', 'login.screen', ['login.email', 'login.password']],
    ['/signup', 'signup.screen', ['signup.name', 'signup.mobile', 'signup.email', 'signup.password']],
    ['/forgot-password', 'forgot.screen', ['forgot.mobile']],
  ])('%s fields have a leading icon', async (url, screenId, ids) => {
    await open(url, screenId);
    for (const id of ids) expect(screen.getByTestId(`${id}.leadingIcon`)).toBeOnTheScreen();
  });
});

// Round 2 client review.
describe('round 2 polish', () => {
  it('the long website password hint is drawn compact so it fits beside the lock icon', async () => {
    await open('/signup', 'signup.screen');
    expect(flat(screen.getByTestId('signup.password').props.style)).toMatchObject({
      fontSize: fontSizes.sm.fontSize,
    });
  });

  // Client review D35 (g05): live check rows under the field, no dashed box or title.
  it('Password rules are plain check rows: no dashed box, no title, 11-pt items', async () => {
    await open('/signup', 'signup.screen');
    const box = screen.getByTestId('signup.requirements');
    expect(flat(box.props.style).borderStyle).toBeUndefined();
    expect(screen.queryByText('Password Requirements:')).toBeNull();
    expect(flat(screen.getByText('At least 8 characters long').props.style)).toMatchObject({
      fontSize: fontSizes.xs.fontSize,
    });
  });

  it('the Candidate pill has the website sparkle', async () => {
    await open('/signup', 'signup.screen');
    expect(screen.getByTestId('signup.role.icon')).toBeOnTheScreen();
  });

  it('forgot password: the block sits under the brand header, not centred far below it', async () => {
    await open('/forgot-password', 'forgot.screen');
    expect(flat(screen.getByTestId('forgot.page').props.style).justifyContent).not.toBe('center');
  });
});

describe('round 3 polish (website auth.tsx buttons and promises)', () => {
  it('forgot password: "Send OTP" has a trailing arrow and the phone step has no icon tile (website)', async () => {
    await open('/forgot-password', 'forgot.screen');
    expect(screen.getByTestId('forgot.submit.trailingIcon')).toBeOnTheScreen();
    expect(screen.queryByTestId('forgot.hero.phone')).toBeNull();
  });
});
