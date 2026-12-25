import fs from 'node:fs';
import path from 'node:path';

import type { ExpoConfig } from 'expo/config';

import makeConfig from '../../../app.config';

function configFor(env: Record<string, string | undefined>): ExpoConfig {
  const saved = { ...process.env };
  Object.assign(process.env, env);
  for (const [k, v] of Object.entries(env)) if (v === undefined) delete process.env[k];
  try {
    return makeConfig({ config: {} } as Parameters<typeof makeConfig>[0]);
  } finally {
    process.env = saved;
  }
}

const pluginNames = (c: ExpoConfig) => (c.plugins ?? []).map((p) => (Array.isArray(p) ? p[0] : p));

describe('expo-updates', () => {
  it.each(['development', 'preview', 'production'])('%s uses the fingerprint runtime version', (variant) => {
    expect(configFor({ APP_VARIANT: variant }).runtimeVersion).toEqual({ policy: 'fingerprint' });
  });

  it('never checks for updates in development', () => {
    expect(configFor({ APP_VARIANT: 'development' }).updates).toMatchObject({
      enabled: false,
      checkAutomatically: 'NEVER',
    });
  });

  it.each(['preview', 'production'])('%s checks on launch, from the EAS project update URL', (variant) => {
    expect(configFor({ APP_VARIANT: variant }).updates).toMatchObject({
      enabled: true,
      url: 'https://u.expo.dev/3bb496c0-6a80-4efe-a672-ccb36ba6fbd9',
      checkAutomatically: 'ON_LOAD',
    });
  });
});

describe('EAS project', () => {
  it('belongs to the client organization (D7), with the project id from eas init', () => {
    const config = configFor({ APP_VARIANT: 'production' });
    expect(config.owner).toBe('apronhanger-candidate');
    expect(config.extra?.eas).toEqual({ projectId: '3bb496c0-6a80-4efe-a672-ccb36ba6fbd9' });
  });
});

describe('store ID (D2, LOCKED by Raj on 2026-10-30)', () => {
  // Permanent once published: changing it makes a new store app with zero users. Never edit these values.
  it('production is work.apronhanger.candidate on Android and iOS', () => {
    const config = configFor({ APP_VARIANT: 'production' });
    expect(config.android?.package).toBe('work.apronhanger.candidate');
    expect(config.ios?.bundleIdentifier).toBe('work.apronhanger.candidate');
  });

  it.each([
    ['development', 'work.apronhanger.candidate.dev'],
    ['preview', 'work.apronhanger.candidate.preview'],
  ])('%s installs next to it as %s', (variant, id) => {
    const config = configFor({ APP_VARIANT: variant });
    expect(config.android?.package).toBe(id);
    expect(config.ios?.bundleIdentifier).toBe(id);
  });
});

describe('which backend each build talks to (D20)', () => {
  const LIVE = /onrender.com|apronhanger.work/;

  it('only the production build uses the live server', () => {
    expect(configFor({ APP_VARIANT: 'production' }).extra?.apiUrl).toBe('https://job-ojsr.onrender.com');
    expect(configFor({ APP_VARIANT: 'development' }).extra?.apiUrl).toBe('http://localhost:3000');
  });

  it('the preview build talks to the staging server by default (D24), never to localhost and never to the live server', () => {
    const url = configFor({ APP_VARIANT: 'preview', PREVIEW_API_URL: undefined, API_URL_OVERRIDE: undefined })
      .extra?.apiUrl;
    expect(url).toBe('https://apronhanger-staging-api.onrender.com');
    expect(url).not.toMatch(/localhost/);
    expect(url).not.toMatch(/job-ojsr\.onrender\.com|apronhanger\.work/);
  });

  it('preview can point at a staging server later (PREVIEW_API_URL)', () => {
    expect(
      configFor({ APP_VARIANT: 'preview', PREVIEW_API_URL: 'https://staging.example.com' }).extra?.apiUrl,
    ).toBe('https://staging.example.com');
  });

  it('allows the staging server on Render (a different host from the live one)', () => {
    const url = 'https://apronhanger-staging-api.onrender.com';
    expect(configFor({ APP_VARIANT: 'development', API_URL_OVERRIDE: url }).extra?.apiUrl).toBe(url);
    expect(configFor({ APP_VARIANT: 'preview', PREVIEW_API_URL: url }).extra?.apiUrl).toBe(url);
  });

  it.each([
    ['preview', { PREVIEW_API_URL: 'https://job-ojsr.onrender.com' }],
    ['preview', { API_URL_OVERRIDE: 'https://job-ojsr.onrender.com' }],
    ['development', { API_URL_OVERRIDE: 'https://apronhanger.work' }],
  ])('refuses to build %s against the live server (%o)', (variant, env) => {
    expect(() => configFor({ APP_VARIANT: variant, ...env })).toThrow(/live server/);
  });

  it('allows plain http to the test backend on Android, except in production', () => {
    const cleartext = (variant: string) => {
      const plugin = (configFor({ APP_VARIANT: variant }).plugins ?? []).find(
        (p) => Array.isArray(p) && p[0] === 'expo-build-properties',
      ) as [string, { android?: { usesCleartextTraffic?: boolean } }] | undefined;
      return plugin?.[1].android?.usesCleartextTraffic;
    };
    expect(cleartext('development')).toBe(true);
    expect(cleartext('preview')).toBe(true);
    expect(cleartext('production')).toBe(false);
    expect(configFor({ APP_VARIANT: 'production' }).extra?.apiUrl).toMatch(LIVE);
  });
});

describe('notification sound', () => {
  it('bundles the app own notification tone for Android (res/raw) and iOS', () => {
    const plugin = (configFor({ APP_VARIANT: 'production' }).plugins ?? []).find(
      (p) => Array.isArray(p) && p[0] === 'expo-notifications',
    ) as [string, { sounds?: string[] }] | undefined;
    expect(plugin?.[1].sounds).toEqual(['./assets/sounds/notification.wav']);
    expect(fs.existsSync(path.join(__dirname, '../../../assets/sounds/notification.wav'))).toBe(true);
  });
});

describe('App Store', () => {
  it('declares that the app uses only exempt encryption (HTTPS), so TestFlight needs no extra paperwork', () => {
    expect(configFor({ APP_VARIANT: 'production' }).ios?.infoPlist).toMatchObject({
      ITSAppUsesNonExemptEncryption: false,
    });
  });
});

describe('iOS privacy manifest (Apple required-reason APIs, docs/store/STORE-RULES.md)', () => {
  const reasons = (category: string) => {
    const manifest = configFor({ APP_VARIANT: 'production' }).ios?.privacyManifests as
      | {
          NSPrivacyAccessedAPITypes?: {
            NSPrivacyAccessedAPIType: string;
            NSPrivacyAccessedAPITypeReasons: string[];
          }[];
        }
      | undefined;
    return manifest?.NSPrivacyAccessedAPITypes?.find((t) => t.NSPrivacyAccessedAPIType === category)
      ?.NSPrivacyAccessedAPITypeReasons;
  };

  it.each([
    ['NSPrivacyAccessedAPICategoryUserDefaults', 'CA92.1'],
    ['NSPrivacyAccessedAPICategoryFileTimestamp', 'C617.1'],
    ['NSPrivacyAccessedAPICategorySystemBootTime', '35F9.1'],
    ['NSPrivacyAccessedAPICategoryDiskSpace', 'E174.1'],
  ])('declares %s with the app-functionality reason %s', (category, reason) => {
    expect(reasons(category)).toContain(reason);
  });

  it('declares no tracking', () => {
    expect(configFor({ APP_VARIANT: 'production' }).ios?.privacyManifests).toMatchObject({
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
    });
  });
});

describe('plugins', () => {
  it('includes expo-secure-store (keeps tokens out of Android backups)', () => {
    expect(pluginNames(configFor({ APP_VARIANT: 'development' }))).toContain('expo-secure-store');
  });
});

describe('brand colours (D32): the Expo template blue is gone', () => {
  const plugin = (c: ExpoConfig, name: string) =>
    (c.plugins ?? []).find((p) => Array.isArray(p) && p[0] === name) as
      [string, Record<string, unknown>] | undefined;

  it.each(['development', 'preview', 'production'])('%s window behind the app is the page colour, not dark grey', (variant) => {
    expect(configFor({ APP_VARIANT: variant }).backgroundColor).toBe('#F7FBFD'); // tokens.background
  });

  it.each(['development', 'preview', 'production'])('%s splash is navy (tokens.navy)', (variant) => {
    expect(plugin(configFor({ APP_VARIANT: variant }), 'expo-splash-screen')?.[1]).toMatchObject({
      backgroundColor: '#0D172F',
    });
  });

  it.each(['development', 'preview', 'production'])(
    '%s notification accent is brand (tokens.brand)',
    (variant) => {
      expect(plugin(configFor({ APP_VARIANT: variant }), 'expo-notifications')?.[1]).toMatchObject({
        color: '#326AD9',
      });
    },
  );

  // R3 #10: the ApronHanger crest sits on the website's page colour (tokens.background), like the iOS icon.
  it('the Android adaptive icon background is the page colour behind the logo', () => {
    expect(configFor({ APP_VARIANT: 'production' }).android?.adaptiveIcon?.backgroundColor).toBe('#F7FBFD');
  });

  // R3 #10: the Expo template's Icon Composer bundle (assets/expo.icon) is gone; iOS uses the logo icon.
  it('iOS uses the ApronHanger icon, not the Expo template bundle', () => {
    const c = configFor({ APP_VARIANT: 'production' });
    expect(c.ios?.icon ?? c.icon).toBe('./assets/images/icon.png');
  });

  it('no file still uses the template blues', () => {
    const json = JSON.stringify(configFor({ APP_VARIANT: 'production' }));
    expect(json).not.toMatch(/#208AEF|#E6F4FE/i);
  });
});

describe('permissions (Phase 3, D26): only camera and photo access, with reason texts', () => {
  const imagePicker = (c: ExpoConfig) =>
    (c.plugins ?? []).find((p) => Array.isArray(p) && p[0] === 'expo-image-picker') as
      [string, Record<string, unknown>] | undefined;

  it.each(['development', 'preview', 'production'])(
    '%s: image picker has camera and photo reasons and no microphone',
    (variant) => {
      const options = imagePicker(configFor({ APP_VARIANT: variant }))?.[1];
      expect(options).toBeDefined();
      expect(typeof options?.cameraPermission).toBe('string');
      expect(String(options?.cameraPermission).length).toBeGreaterThan(20);
      expect(typeof options?.photosPermission).toBe('string');
      expect(String(options?.photosPermission).length).toBeGreaterThan(20);
      expect(options?.microphonePermission).toBe(false);
    },
  );

  it('blocks the microphone and the broad storage permissions that libraries add on their own', () => {
    expect(configFor({ APP_VARIANT: 'production' }).android?.blockedPermissions).toEqual(
      expect.arrayContaining([
        'android.permission.RECORD_AUDIO',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.READ_MEDIA_VIDEO',
        'android.permission.READ_MEDIA_AUDIO',
      ]),
    );
  });
});

describe('permissions: no Face ID text (the app does not use biometrics)', () => {
  it('turns off the Face ID usage text that expo-secure-store adds by default', () => {
    const secureStore = (configFor({ APP_VARIANT: 'production' }).plugins ?? []).find(
      (p) => Array.isArray(p) && p[0] === 'expo-secure-store',
    ) as [string, Record<string, unknown>] | undefined;
    expect(secureStore?.[1]).toMatchObject({ faceIDPermission: false });
  });
});

describe('permissions: no biometrics, no screen overlay in store builds', () => {
  const blocked = (variant: string) => configFor({ APP_VARIANT: variant }).android?.blockedPermissions ?? [];

  it.each(['development', 'preview', 'production'])(
    '%s blocks the biometric permissions secure-store pulls in',
    (variant) => {
      expect(blocked(variant)).toEqual(
        expect.arrayContaining(['android.permission.USE_BIOMETRIC', 'android.permission.USE_FINGERPRINT']),
      );
    },
  );

  it.each(['preview', 'production'])(
    '%s blocks SYSTEM_ALERT_WINDOW (only the developer menu needs it)',
    (variant) => {
      expect(blocked(variant)).toContain('android.permission.SYSTEM_ALERT_WINDOW');
    },
  );

  it('development keeps it (developer menu overlay)', () => {
    expect(blocked('development')).not.toContain('android.permission.SYSTEM_ALERT_WINDOW');
  });
});

describe('push notifications (Phase 4)', () => {
  it.each(['development', 'preview', 'production'])('%s has the expo-notifications plugin', (variant) => {
    expect(pluginNames(configFor({ APP_VARIANT: variant }))).toContain('expo-notifications');
  });

  it('adds the Firebase file only when one is supplied (EAS file variable)', () => {
    expect(
      configFor({ APP_VARIANT: 'production', GOOGLE_SERVICES_JSON: undefined }).android?.googleServicesFile,
    ).toBeUndefined();
    expect(
      configFor({ APP_VARIANT: 'production', GOOGLE_SERVICES_JSON: '/tmp/google-services.json' }).android
        ?.googleServicesFile,
    ).toBe('/tmp/google-services.json');
  });

  it('allows the notification permission that Android 13+ asks for', () => {
    expect(configFor({ APP_VARIANT: 'production' }).android?.blockedPermissions).not.toContain(
      'android.permission.POST_NOTIFICATIONS',
    );
  });

  // expo-notifications' badge library adds app-icon-badge and shortcut permissions for every launcher maker, and a
  // "run at startup" permission for re-scheduling local notifications. The app sets no badge and schedules nothing
  // (every notification is a remote push from the server), and the Play listing would show them to users.
  describe.each(['development', 'preview', 'production'])(
    '%s blocks what only badges and local scheduling use',
    (variant) => {
      const blocked = () => configFor({ APP_VARIANT: variant }).android?.blockedPermissions ?? [];

      it('blocks the badge, shortcut and start-at-boot permissions', () => {
        expect(blocked()).toEqual(
          expect.arrayContaining([
            'android.permission.RECEIVE_BOOT_COMPLETED',
            'android.permission.READ_APP_BADGE',
            'com.android.launcher.permission.INSTALL_SHORTCUT',
            'com.android.launcher.permission.UNINSTALL_SHORTCUT',
            'com.android.launcher.permission.READ_SETTINGS',
            'com.android.launcher.permission.WRITE_SETTINGS',
            'com.anddoes.launcher.permission.UPDATE_COUNT',
            'com.htc.launcher.permission.READ_SETTINGS',
            'com.htc.launcher.permission.UPDATE_SHORTCUT',
            'com.huawei.android.launcher.permission.CHANGE_BADGE',
            'com.huawei.android.launcher.permission.READ_SETTINGS',
            'com.huawei.android.launcher.permission.WRITE_SETTINGS',
            'com.majeur.launcher.permission.UPDATE_BADGE',
            'com.oppo.launcher.permission.READ_SETTINGS',
            'com.oppo.launcher.permission.WRITE_SETTINGS',
            'com.sec.android.provider.badge.permission.READ',
            'com.sec.android.provider.badge.permission.WRITE',
            'com.sonyericsson.home.permission.BROADCAST_BADGE',
            'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
            'me.everything.badger.permission.BADGE_COUNT_READ',
            'me.everything.badger.permission.BADGE_COUNT_WRITE',
          ]),
        );
      });

      it('keeps what receiving a push needs', () => {
        expect(blocked()).not.toEqual(
          expect.arrayContaining([
            expect.stringMatching(
              /^(android\.permission\.(INTERNET|WAKE_LOCK|VIBRATE|POST_NOTIFICATIONS|ACCESS_NETWORK_STATE)|com\.google\.android\.c2dm\.permission\.RECEIVE)$/,
            ),
          ]),
        );
      });
    },
  );
});

describe('app links (Phase 4): apronhanger.work opens the app, in the store build only', () => {
  const filters = (variant: string) => configFor({ APP_VARIANT: variant }).android?.intentFilters ?? [];

  it('production verifies https links for apronhanger.work on the known paths', () => {
    const f = filters('production');
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ action: 'VIEW', autoVerify: true, category: ['BROWSABLE', 'DEFAULT'] });
    const data = f[0]?.data as { scheme: string; host: string; pathPrefix: string }[];
    expect(data.every((d) => d.scheme === 'https' && d.host === 'apronhanger.work')).toBe(true);
    expect(data.map((d) => d.pathPrefix)).toEqual(
      expect.arrayContaining(['/jobs', '/applications', '/profile', '/saved-jobs']),
    );
  });

  it.each(['development', 'preview'])(
    '%s claims no web links (its package id is not in assetlinks.json)',
    (variant) => {
      expect(filters(variant)).toEqual([]);
      expect(configFor({ APP_VARIANT: variant }).ios?.associatedDomains).toBeUndefined();
    },
  );

  it('production declares the iOS associated domain', () => {
    expect(configFor({ APP_VARIANT: 'production' }).ios?.associatedDomains).toEqual([
      'applinks:apronhanger.work',
    ]);
  });
});
