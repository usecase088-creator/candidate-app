// Client 2026-12-21: "if someone hasn't filled the profile details completely then something like this should come
// on the homepage" (an incomplete-profile nudge; our own look, not the reference's). One card under the hero while the
// profile strength is under 100%: the percent, the next thing to add, and one button into the profile form. Hidden
// for this visit by the cross (component state, like the old build strip).
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { fontSizes, gradients, hero, radius, shadows, spacing, touchSlop } from '@/theme/tokens';

import { withAlpha } from '../withAlpha';

const CLOSE = { ios: 'xmark', android: 'close', web: 'close' } as const;
const ARROW = { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' } as const;
const CLOSE_SIZE = 28;
const TRACK = 6;

type Props = {
  /** Profile strength 0-100 (profileStrength); 0 when there is no profile yet. */
  percent: number;
  /** The next thing to add ("Add your registration number"); none when there is no profile yet. */
  nextFix?: string;
  onPress: () => void;
  onDismiss: () => void;
};

export function ProfileNudgeCard({ percent, nextFix, onPress, onDismiss }: Props) {
  const fresh = percent <= 0;
  const title = fresh ? 'Build your ApronHanger CV in one go' : `Your profile is ${percent}% complete`;
  const line = fresh
    ? "Fill the detailed form once and we'll generate your CV and unlock Quick Apply on every job."
    : (nextFix ?? 'Complete it to get found by recruiters.');
  const cta = fresh ? 'Fill the form' : 'Complete profile';
  return (
    <View testID="home.nudge" style={styles.card}>
      <LinearGradient
        colors={gradients.filters.colors}
        locations={gradients.filters.locations}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.row}>
        <View style={styles.text}>
          <AppText variant="heading" maxFontSizeMultiplier={1.5} style={styles.ink}>
            {title}
          </AppText>
          <AppText
            testID="home.nudge.fix"
            variant="secondary"
            maxFontSizeMultiplier={1.5}
            style={[styles.inkSoft, styles.line]}
          >
            {line}
          </AppText>
        </View>
        <AppText
          testID="home.nudge.percent"
          weight="extrabold"
          tabular
          maxFontSizeMultiplier={1.2}
          style={styles.percent}
        >
          {`${Math.max(0, Math.min(100, Math.round(percent)))}%`}
        </AppText>
      </View>
      <View
        testID="home.nudge.track"
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
      >
        <View testID="home.nudge.fill" style={[styles.fill, { width: `${Math.max(2, percent)}%` }]} />
      </View>
      <PressableScale
        testID="home.nudge.cta"
        accessibilityRole="button"
        accessibilityLabel={cta}
        onPress={onPress}
        style={styles.cta}
      >
        <AppText variant="button" color="primary" maxFontSizeMultiplier={1.3}>
          {cta}
        </AppText>
        <Icon name={ARROW} tintColor={gradients.filters.colors[1]} size={16} />
      </PressableScale>
      <PressableScale
        testID="home.nudge.dismiss"
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        hitSlop={touchSlop(CLOSE_SIZE)}
        onPress={onDismiss}
        style={styles.close}
      >
        <Icon name={CLOSE} tintColor={hero.inkSoft} size={16} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing['4'],
    marginTop: spacing['4'],
    padding: spacing['4'],
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: gradients.filters.colors[0],
    boxShadow: shadows.card,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing['3'], paddingRight: CLOSE_SIZE },
  text: { flex: 1 },
  ink: { color: hero.ink },
  inkSoft: { color: hero.inkSoft },
  line: { marginTop: spacing['1'] },
  percent: { ...fontSizes['3xl'], color: hero.ink },
  track: {
    marginTop: spacing['3'],
    height: TRACK,
    borderRadius: radius.full,
    backgroundColor: withAlpha(hero.ink, 0.18),
    overflow: 'hidden',
  },
  fill: { height: TRACK, borderRadius: radius.full, backgroundColor: hero.accent },
  cta: {
    marginTop: spacing['3'],
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['2'],
    minHeight: 40,
    paddingHorizontal: spacing['4'],
    borderRadius: radius.full,
    backgroundColor: hero.ink,
  },
  close: {
    position: 'absolute',
    top: spacing['2'],
    right: spacing['2'],
    width: CLOSE_SIZE,
    height: CLOSE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
});
