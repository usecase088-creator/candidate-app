import { type ReactNode, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { useAnnounce } from '@/components/ui/useAnnounce';
import { confirmAction } from '@/lib/confirm';
import { openAppSettings, type PickResult, pickGalleryPhotos, takePhoto } from '@/features/uploads/pickers';
import { colors, radius, spacing } from '@/theme/tokens';

import { useAvatar } from '../hooks/useAvatar';
import { type PhotoAction, PhotoSheet } from './PhotoSheet';

/** UI round 3: the website header avatar (68 + its 3-pt ring), on the left of the name. */
const SIZE = 72;
const BADGE = 28;
/** Pads the 28-pt badge's touch area to 44 without changing its drawn size. */
const BADGE_SLOP = (44 - BADGE) / 2;
const CAMERA = { ios: 'camera', android: 'photo_camera', web: 'photo_camera' } as const;

/**
 * Profile picture (UI round 3: the website header row): 72-pt avatar with a brand ring and a camera badge on the left;
 * `children` (name, headline) and the photo hint sit beside it, left-aligned. D32 R2 (issue 12): one control;
 * the avatar and the badge both open the photo sheet (Take photo / Choose from gallery / Remove photo / Cancel).
 * Same type and size rules as the website (5 MB), its hint under the avatar and its success toasts.
 */
export function AvatarSection({
  testID,
  avatarUrl,
  name,
  children,
}: {
  testID: string;
  avatarUrl?: string | null;
  name: string;
  children?: ReactNode;
}) {
  const { set, remove } = useAvatar();
  const toast = useToast();
  const [sheet, setSheet] = useState(false);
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

  function onPick(action: PhotoAction) {
    if (action === 'camera') void choose(takePhoto);
    else if (action === 'gallery') void choose(() => pickGalleryPhotos(false));
    else void onRemove();
  }

  const open = () => setSheet(true);
  return (
    <View style={styles.wrap}>
      <View testID={testID} style={styles.row}>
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
            <Avatar testID="profile.photo" name={name} uri={avatarUrl} size={SIZE} ring />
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
            style={styles.badge}
          >
            <Icon name={CAMERA} size={16} tintColor={colors.brandForeground} />
          </PressableScale>
        </View>
        <View testID="profile.hero.side" style={styles.side}>
          {children}
        </View>
      </View>
      {/* Website .ph-avatar-hint: the photo rules belong to the avatar, not to the name and headline. */}
      {/* No fixed line height: at font scale 2 the capped text kept a tall line box (round 2 review, x07). */}
      <AppText testID="profile.photo.hint" variant="caption" color="mutedForeground" style={styles.hint}>
        Max file size: 5MB • JPG, PNG, or WEBP
      </AppText>
      <PhotoSheet
        visible={sheet}
        canRemove={Boolean(avatarUrl)}
        onClose={() => setSheet(false)}
        onPick={onPick}
      />
      {message ? (
        <AppText
          testID="profile.photo.error"
          variant="secondary"
          color="errorText"
          accessibilityLiveRegion="polite"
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
