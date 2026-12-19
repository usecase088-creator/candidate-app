import { type ReactNode, useState } from 'react';
import { ActivityIndicator, type GestureResponderEvent, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { type MenuAnchor, type MenuItem, OriginMenu } from '@/components/ui/OriginMenu';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { useAnnounce } from '@/components/ui/useAnnounce';
import { confirmAction } from '@/lib/confirm';
import { openAppSettings, type PickResult, pickGalleryPhotos, takePhoto } from '@/features/uploads/pickers';
import { colors, radius, spacing } from '@/theme/tokens';

import { useAvatar } from '../hooks/useAvatar';
import { AvatarRing } from './AvatarRing';
import { afterSheetClose } from './afterSheetClose';

/** UI round 3: the website header avatar (68 + its 3-pt ring), on the left of the name. */
const SIZE = 72;
/** Profile redesign: the completeness ring around the avatar (4-pt stroke, 4-pt gap). */
const RING = SIZE + 16;
const BADGE = 28;
/** Pads the 28-pt badge's touch area to 44 without changing its drawn size. */
const BADGE_SLOP = (44 - BADGE) / 2;
const CAMERA = { ios: 'camera', android: 'photo_camera', web: 'photo_camera' } as const;

/**
 * Profile picture (UI round 3: the website header row): 72-pt avatar with a brand ring and a camera badge on the left;
 * `children` (name, headline) and the photo hint sit beside it, left-aligned. D32 R2 (issue 12): one control;
 * the avatar and the badge both open the photo options. Client UI round (Dec 2026, "origin-aware menu"): they are a
 * small menu that grows out of the spot that was tapped (Take photo / Choose from gallery / Remove photo).
 * Same type and size rules as the website (5 MB), its hint under the avatar and its success toasts.
 */
export function AvatarSection({
  testID,
  avatarUrl,
  name,
  ringPercent,
  onDark = false,
  children,
}: {
  testID: string;
  avatarUrl?: string | null;
  name: string;
  /** Profile redesign: draws the completeness ring around the avatar (testID `profile.completeness`). */
  ringPercent?: number;
  /** On the gradient cover: light hint text, errors on a white chip. */
  onDark?: boolean;
  children?: ReactNode;
}) {
  const { set, remove } = useAvatar();
  const toast = useToast();
  const [menu, setMenu] = useState<MenuAnchor | null>(null);
  const [message, setMessage] = useState<string>();
  useAnnounce(message);
  const [denied, setDenied] = useState(false);
  const busy = set.isPending || remove.isPending;

  async function choose(pick: () => Promise<PickResult>) {
    setMessage(undefined);
    setDenied(false);
    const res = await pick();
    if (res.kind === 'denied') {
      setDenied(!res.canAskAgain);
      setMessage('Camera access is needed to take a photo.');
    } else if (res.kind === 'error') setMessage(res.message);
    else if (res.kind === 'picked' && res.files[0]) {
      set.mutate(res.files[0], {
        onSuccess: () => toast.show('Profile picture updated successfully!', { variant: 'success' }),
        onError: (e) => setMessage(e.message),
      });
    }
  }

  async function onRemove() {
    const ok = await confirmAction({
      title: 'Remove profile picture?',
      message: 'Your picture will be deleted.',
      confirmLabel: 'Remove',
    });
    if (ok)
      remove.mutate(undefined, {
        onSuccess: () => toast.show('Profile picture removed.', { variant: 'success' }),
        onError: (e) => setMessage(e.message),
      });
  }

  // The menu has closed when an item runs; the camera or picker still waits for the modal to be gone (afterSheetClose).
  const items: MenuItem[] = [
    { key: 'camera', label: 'Take photo', onPress: () => afterSheetClose(() => void choose(takePhoto)) },
    {
      key: 'gallery',
      label: 'Choose from gallery',
      onPress: () => afterSheetClose(() => void choose(() => pickGalleryPhotos(false))),
    },
    ...(avatarUrl
      ? [{ key: 'remove', label: 'Remove photo', destructive: true, onPress: () => afterSheetClose(() => void onRemove()) }]
      : []),
  ];

  // Grows from where the finger touched (the avatar or its badge); a press without a position starts at the corner.
  const open = (e?: GestureResponderEvent) => {
    const x = e?.nativeEvent?.pageX ?? 0;
    const y = e?.nativeEvent?.pageY ?? 0;
    setMenu({ x, y, width: 0, height: 0 });
  };
  const avatar = (
  <View style={styles.avatarWrap}>
        <PressableScale
          testID="profile.photo.open"
          accessibilityLabel="Profile photo"
          accessibilityHint="Opens the photo options"
          accessibilityState={{ busy }}
          disabled={busy}
          onPress={open}
          style={styles.avatarPress}
        >
          <Avatar testID="profile.photo" name={name} uri={avatarUrl} size={SIZE} ring={ringPercent === undefined} />
          {busy ? (
            <View testID="profile.photo.busy" style={styles.busy}>
              <ActivityIndicator color={colors.brandForeground} />
            </View>
          ) : null}
        </PressableScale>
        <PressableScale
          testID="profile.photo.change"
          accessibilityLabel="Change photo"
          // The avatar itself opens the same sheet: one element for screen readers, the badge is for touch only.
          accessible={false}
          importantForAccessibility="no"
          hitSlop={BADGE_SLOP}
          disabled={busy}
          onPress={open}
          style={[styles.badge, ringPercent !== undefined && styles.badgeTop]}
        >
          <Icon name={CAMERA} size={16} tintColor={colors.brandForeground} />
        </PressableScale>
      </View>
  );
  return (
    <View style={styles.wrap}>
      <View testID={testID} style={styles.row}>
        {ringPercent === undefined ? avatar : (
          <AvatarRing testID="profile.completeness" percent={ringPercent} size={RING}>
            {avatar}
          </AvatarRing>
        )}
        <View testID="profile.hero.side" style={styles.side}>
          {children}
        </View>
      </View>
      {/* Website .ph-avatar-hint: the photo rules belong to the avatar, not to the name and headline. */}
      {/* No fixed line height: at font scale 2 the capped text kept a tall line box (round 2 review, x07). */}
      <AppText
        testID="profile.photo.hint"
        variant="caption"
        color={onDark ? 'primaryForegroundMuted' : 'mutedForeground'}
        style={styles.hint}
      >
        Max file size: 5MB • JPG, PNG, or WEBP
      </AppText>
      {menu ? (
        <OriginMenu testID="profile.photo.menu" anchor={menu} items={items} onClose={() => setMenu(null)} />
      ) : null}
      {message ? (
        <AppText
          testID="profile.photo.error"
          variant="secondary"
          color="errorText"
          accessibilityLiveRegion="polite"
          style={onDark ? styles.errorChip : undefined}
        >
          {message}
        </AppText>
      ) : null}
      {denied ? (
        <Button
          testID="profile.photo.settings"
          label="Open settings"
          variant="secondary"
          size="sm"
          fullWidth={false}
          onPress={() => void openAppSettings()}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { lineHeight: undefined },
  wrap: { gap: spacing['2'], alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing['4'], alignSelf: 'stretch' },
  side: { flex: 1, minWidth: 0, gap: spacing['1'] },
  avatarWrap: { width: SIZE, height: SIZE },
  avatarPress: { width: SIZE, height: SIZE, borderRadius: radius.full },
  busy: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.full,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // With the ring the percentage pill takes the bottom edge, so the camera badge moves to the top right.
  badgeTop: { bottom: undefined, top: -2 },
  errorChip: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingHorizontal: spacing['2'],
    paddingVertical: spacing['1'],
    overflow: 'hidden',
  },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: BADGE,
    height: BADGE,
    borderRadius: radius.full,
    backgroundColor: colors.brand,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
