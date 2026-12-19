import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, ICON_BUTTON, MIN_TOUCH, radius, spacing, touchSlop } from '@/theme/tokens';

import { LiquidHeart } from './LiquidHeart';

type Props = {
  /** `job.save.{jobId}` etc. */
  testID: string;
  saved: boolean;
  onPress: () => void;
  /** "icon": the heart on cards. "button": "Save job" / "Saved" on job details. */
  /** `square`: a 44-pt outlined heart for a sticky bar next to a wide primary (review D35). */
  variant?: 'icon' | 'button' | 'square';
  /** Button variant height: lg 48 (default) or md 44, to sit next to a md Button in a sticky bar (D32). */
  size?: 'lg' | 'md';
};

const ICON_BOX = ICON_BUTTON;

/**
 * R3 #2 (kept for the liquid heart): only the user's own save celebrates. A press on an unsaved heart arms it for
 * that job (testID); the heart celebrates when `saved` is true for the same job. The saved list arriving, a recycled
 * list cell showing another (saved) job, or a save from elsewhere after an unsave never celebrate.
 */
function useCelebrate(testID: string, saved: boolean) {
  const [armedFor, setArmedFor] = useState<string | null>(null);
  const arm = () => setArmedFor(saved ? null : testID);
  return { arm, celebrate: saved && armedFor === testID };
}

/** Website SaveJobButton. Labels: "Save job" / "Remove from saved jobs" (icon), "Save job" / "Saved" (button). */
export function SaveButton({ testID, saved, onPress, variant = 'icon', size = 'lg' }: Props) {
  const { arm, celebrate } = useCelebrate(testID, saved);
  const press = () => {
    arm();
    onPress();
  };

  if (variant === 'square') {
    return (
      <PressableScale
        testID={testID}
        accessibilityLabel={saved ? 'Remove from saved jobs' : 'Save job'}
        accessibilityState={{ selected: saved }}
        haptic="light"
        onPress={press}
        style={[styles.button, styles.square, saved && styles.buttonSaved]}
      >
        <LiquidHeart testID={`${testID}.icon`} saved={saved} celebrate={celebrate} size={22} />
      </PressableScale>
    );
  }

  if (variant === 'button') {
    return (
      <PressableScale
        testID={testID}
        accessibilityLabel={saved ? 'Saved' : 'Save job'}
        accessibilityState={{ selected: saved }}
        haptic="light"
        onPress={press}
        style={[styles.button, size === 'md' && styles.buttonMd, saved && styles.buttonSaved]}
      >
        <LiquidHeart testID={`${testID}.icon`} saved={saved} celebrate={celebrate} size={18} />
        <AppText variant="label" color="foreground">
          {saved ? 'Saved' : 'Save job'}
        </AppText>
      </PressableScale>
    );
  }

  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={saved ? 'Remove from saved jobs' : 'Save job'}
      accessibilityState={{ selected: saved }}
      haptic="light"
      pressScale={0.9}
      hitSlop={touchSlop(ICON_BOX)}
      onPress={press}
      style={styles.icon}
    >
      <LiquidHeart testID={`${testID}.icon`} saved={saved} celebrate={celebrate} size={24} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: ICON_BOX,
    height: ICON_BOX,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
  button: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing['2'],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: spacing['4'],
  },
  square: { width: 44, height: 44, minHeight: 44, paddingHorizontal: 0 },
  buttonMd: { minHeight: 44, paddingHorizontal: spacing['3'] },
  buttonSaved: { borderColor: colors.heart, backgroundColor: colors.heartSoft },
});
