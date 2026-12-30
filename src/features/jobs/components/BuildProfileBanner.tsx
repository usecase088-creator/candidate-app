import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, gradients, radius, shadows, spacing, touchSlop } from '@/theme/tokens';

import { withAlpha } from './withAlpha';

const DOC = { ios: 'doc.text', android: 'description', web: 'description' } as const;
const CLOSE = { ios: 'xmark', android: 'close', web: 'close' } as const;
const SPARKLES = { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' } as const;
const ARROW = { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' } as const;
const CLOSE_SIZE = 28;
/** Website h-8 buttons and h-8 document tile. */
const STRIP_BUTTON = 32;
const TILE = 32;
/** Website: bg-gradient-to-r from-brand-soft via-surface to-brand-soft/50. */
const WASH = [colors.brandSoft, colors.surface, withAlpha(colors.brandSoft, 0.5)] as const;

type Props =
  | { guest: true; onCreateAccount: () => void; onBuildCv: () => void; onDismiss: () => void }
  | { guest: false; onFillForm: () => void; onDismiss: () => void };

/**
 * Website routes/index.tsx "build banner", shown while the visitor has no profile. Client review 2026-12-12: the
 * website's slim full-width strip above the hero (brand-soft wash, bottom edge, 12/11-pt text, 32-pt buttons with a
 * sparkle on "Create Account" and an arrow after "Build CV"), not a big card. testIDs `home.banner*`.
 */
export function BuildProfileBanner(props: Props) {
  const { guest, onDismiss } = props;
  return (
    <View testID="home.banner" style={styles.strip}>
      <LinearGradient
        colors={WASH}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.top}>
        <View style={styles.tile}>
          <Icon name={DOC} size={16} tintColor={colors.primaryForeground} />
        </View>
        <View style={styles.text}>
          <AppText variant="secondary" weight="semibold" maxFontSizeMultiplier={1.5}>
            {guest
              ? 'Join 1.2L+ healthcare professionals on ApronHanger'
              : 'Build your ApronHanger CV in one go'}
          </AppText>
          <AppText variant="caption" weight="regular" color="mutedForeground" maxFontSizeMultiplier={1.5}>
            {guest
              ? 'Create your candidate profile to get verified, unlock one-click applications, and get discovered by top hospitals.'
              : "Fill the detailed form once and we'll generate your CV and unlock Quick Apply on every job."}
          </AppText>
        </View>
        <PressableScale
          testID="home.banner.dismiss"
          accessibilityLabel="Dismiss banner"
          pressScale={0.9}
          hitSlop={touchSlop(CLOSE_SIZE)}
          onPress={onDismiss}
          style={styles.close}
        >
          <Icon name={CLOSE} size={16} tintColor={colors.mutedForeground} />
        </PressableScale>
      </View>
      <View style={styles.actions}>
        {props.guest ? (
          <>
            <StripButton
              testID="home.banner.signup"
              label="Create Account"
              filled
              leading={SPARKLES}
              onPress={props.onCreateAccount}
            />
            <StripButton testID="home.banner.buildCv" label="Build CV" trailing onPress={props.onBuildCv} />
          </>
        ) : (
          <StripButton
            testID="home.banner.fillForm"
            label="Fill the form"
            filled
            trailing
            onPress={props.onFillForm}
          />
        )}
      </View>
    </View>
  );
}

/** Website h-8 text-xs buttons: the filled one is the navy "shiny" gradient, the other an outline. */
function StripButton({
  testID,
  label,
  filled = false,
  leading,
  trailing = false,
  onPress,
}: {
  testID: string;
  label: string;
  filled?: boolean;
  leading?: typeof SPARKLES;
  trailing?: boolean;
  onPress: () => void;
}) {
  const fg = filled ? colors.primaryForeground : colors.foreground;
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={touchSlop(STRIP_BUTTON)}
      onPress={onPress}
      style={[styles.button, filled ? styles.buttonFilled : styles.buttonOutline]}
    >
      {filled && (
        <LinearGradient
          colors={gradients.signup.colors}
          locations={gradients.signup.locations}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      {leading && <Icon testID={`${testID}.icon`} name={leading} size={14} tintColor={colors.warning} />}
      <AppText
        variant="secondary"
        weight="semibold"
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        style={{ color: fg }}
      >
        {label}
      </AppText>
      {trailing && <Icon testID={`${testID}.arrow`} name={ARROW} size={14} tintColor={fg} />}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  // Website: px-4 py-3, border-b, full width (no card).
  strip: {
    gap: spacing['3'],
    paddingHorizontal: spacing['4'],
    paddingVertical: spacing['3'],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
    overflow: 'hidden',
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing['3'] },
  tile: {
    width: TILE,
    height: TILE,
    marginTop: spacing['0.5'],
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing['0.5'] },
  close: {
    width: CLOSE_SIZE,
    height: CLOSE_SIZE,
    marginTop: -spacing['1'],
    marginRight: -spacing['1'],
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Website pl-11: the buttons line up with the text, not the tile.
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'], paddingLeft: TILE + spacing['3'] },
  button: {
    height: STRIP_BUTTON,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing['1'] + spacing['0.5'],
    paddingHorizontal: spacing['3'] + spacing['0.5'],
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  buttonFilled: { backgroundColor: colors.primary, boxShadow: shadows.soft },
  buttonOutline: {
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    boxShadow: shadows.soft,
  },
});
