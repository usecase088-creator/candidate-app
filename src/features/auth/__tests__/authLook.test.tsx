// Client review 2026-12-12 (phone screenshots g02-g06): brand on every auth screen, website text sizes, field icons.
import { useFonts } from 'expo-font';
import { renderRouter, screen } from 'expo-router/testing-library';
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
    expect(flat(screen.getByText('Sign In').props.style)).toMatchObject({ fontSize: fontSizes.sm.fontSize });
    expect(flat(screen.getByText('Create Account').props.style)).toMatchObject({ fontSize: fontSizes.sm.fontSize });
  });

  it('"New to ApronHanger?" card: 14-pt title, 12-pt text (website h3 text-sm, p text-xs)', async () => {
    await open('/login', 'login.screen');
    expect(flat(screen.getByText('New to ApronHanger?').props.style)).toMatchObject({
      fontSize: fontSizes.base.fontSize,
    });
    expect(
      flat(
        screen.getByText(
          'Build your verified candidate profile and unlock one-click applications to top hospitals.',
        ).props.style,
      ),
    ).toMatchObject({ fontSize: fontSizes.sm.fontSize });
  });

  it('"Browse jobs without signing in" is centred, not pushed left', async () => {
    await open('/login', 'login.screen');
    expect(flat(screen.getByTestId('login.browse').props.style).alignSelf).toBe('center');
  });

  it('consent text is 12-pt muted (website text-xs text-muted-foreground) with a smaller box', async () => {
    await open('/signup', 'signup.screen');
    const text = screen.getByText(/I would like to receive relevant job alerts/);
    expect(flat(text.props.style)).toMatchObject({
      fontSize: fontSizes.sm.fontSize,
      color: colors.mutedForeground,
    });
    expect(flat(screen.getByTestId('signup.alerts.box').props.style).width).toBeLessThanOrEqual(18);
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
