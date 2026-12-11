import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme/tokens';

import { Icon } from './Icon';

export type LogoTileSize = 40 | 48 | 56;

export type LogoTileProps = {
  testID: string;
  /** Hospital name: the spoken label. */
  name: string;
  uri?: string | null;
  size?: LogoTileSize;
};

/** First letter of the first two words, uppercased ("Seed City Multispeciality Hospital" -> "SC"). */
export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toUpperCase();
}

/**
 * Hospital logo box: the logo (cached by expo-image) over the website's building icon on brand-soft, which shows
 * until the logo loads or if it fails (website JobCard; client asked for website parity, 2026-12-12, replaces D32 initials).
 */
export function LogoTile({ testID, name, uri, size = 40 }: LogoTileProps) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showImage = Boolean(uri) && uri !== failedUri;
  const box = { width: size, height: size, borderRadius: size >= 48 ? radius.md : radius.sm };
  const trimmed = name.trim();
  return (
    <View
      testID={testID}
      accessibilityRole="image"
      accessibilityLabel={trimmed ? `${trimmed} logo` : 'Hospital logo'}
      style={[styles.tile, box]}
    >
      <Icon
        testID={`${testID}.icon`}
        name={{ ios: 'building.2', android: 'business', web: 'business' }}
        tintColor={colors.primary}
        size={Math.round(size * 0.45)}
      />
      {showImage && uri ? (
        <>
          <Image
            testID={`${testID}.image`}
            source={{ uri }}
            contentFit="contain"
            transition={150}
            cachePolicy="memory-disk"
            accessible={false}
            onError={() => setFailedUri(uri)}
            style={[StyleSheet.absoluteFill, styles.image, { borderRadius: box.borderRadius }]}
          />
          <View
            testID={`${testID}.ring`}
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.ring, { borderRadius: box.borderRadius }]}
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.brandSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  image: { backgroundColor: colors.surface },
  ring: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator },
});
