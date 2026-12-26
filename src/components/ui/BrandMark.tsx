import { Image } from 'expo-image';
import { type StyleProp, StyleSheet, type TextStyle, View } from 'react-native';

import { fontSizes, headingLetterSpacing, spacing } from '@/theme/tokens';

import { AppText } from './Text';

/**
 * R3 #10: the ApronHanger crest from the website (`../job/candidates/public/logo (1).webp`, 96x130), upscaled to
 * 290x390. Replace assets/images/brand/logo.png when the client sends the original artwork.
 */
export const BRAND_LOGO = require('../../../assets/images/brand/logo.png') as number;
/** Width / height of the crest. */
const ASPECT = 96 / 130;

export type BrandMarkProps = {
  testID: string;
  /** Height of the crest in pt (default 28, the website header's logo). */
  size?: number;
  /** "ApronHanger" after the crest (default on). */
  wordmark?: boolean;
  /** Overrides for the wordmark text (size, colour). */
  textStyle?: StyleProp<TextStyle>;
};

/** The website header's brand: crest + "ApronHanger". Read as one element named "ApronHanger". */
export function BrandMark({ testID, size = 28, wordmark = true, textStyle }: BrandMarkProps) {
  return (
    <View testID={testID} accessible accessibilityLabel="ApronHanger" style={styles.row}>
      <Image
        testID={`${testID}.logo`}
        source={BRAND_LOGO}
        contentFit="contain"
        accessible={false}
        style={{ height: size, width: Math.round(size * ASPECT) }}
      />
      {wordmark ? (
        <AppText
          testID={`${testID}.text`}
          weight="bold"
          color="primary"
          numberOfLines={1}
          // At 320 dp with the largest text it was cut ("ApronHan…") between the menu and the bell, and beside the wider
          // Sign in button: a lower cap, and it shrinks to its room instead of being cut.
          maxFontSizeMultiplier={1.3}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={[styles.wordmark, textStyle]}
        >
          ApronHanger
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'], flexShrink: 1 },
  wordmark: {
    ...fontSizes.xl,
    letterSpacing: headingLetterSpacing(fontSizes.xl.fontSize),
    flexShrink: 1,
  },
});
