// The five-stage progress of an application on a list card (website: Timeline in routes/applications.tsx).
// Client review 2026-12-12: back to the website's five small numbered dots joined by thin lines (D32's 4-pt bar and
// "Step n of 5" caption made the card tall and heavy). The stage name is spoken; the pill shows the status.
// Closed applications show the website sentence in a tinted box instead of the dots.
// Review D35 (s31): each dot has a tiny stage name under it (the website shows the names beside the dots on wide
// screens); five equal columns, the joining lines run from dot to dot.
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/Text';
import { colors, radius, spacing } from '@/theme/tokens';

import { TIMELINE_STEPS, timelineView } from '../logic/status';

const DOT = 20;
/** Website Timeline (applications.tsx:329-337): a done "Documents" dot is amber-600, a done "Offer & Joining" emerald-600. */
export const DONE_FILL: Record<number, string> = { 3: colors.amberSolid, 4: colors.emeraldSolid };
/** Short stage names that fit five columns at 320 pt (spoken in full through the progress label). */
const SHORT_NAMES = ['Applied', 'Reviewed', 'Interview', 'Docs', 'Offer'] as const;

export function ProgressSegments({ testID, status }: { testID: string; status: string }) {
  const view = timelineView(status);

  if (view.kind === 'message') {
    const danger = view.tone === 'danger';
    return (
      <View testID={testID} style={[styles.box, danger ? styles.boxDanger : styles.boxMuted]}>
        <AppText variant="secondary" color={danger ? 'errorText' : 'mutedForeground'}>
          {view.text}
        </AppText>
      </View>
    );
  }

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: TIMELINE_STEPS.length, now: view.current + 1 }}
      accessibilityLabel={`Progress: step ${view.current + 1} of ${TIMELINE_STEPS.length}, ${TIMELINE_STEPS[view.current] ?? ''}`}
      style={styles.row}
    >
      {TIMELINE_STEPS.map((step, i) => {
        const done = i <= view.current;
        const fill = DONE_FILL[i];
        const last = i === TIMELINE_STEPS.length - 1;
        return (
          <View key={step} testID={`${testID}.step.${i}`} style={styles.step}>
            <View style={styles.track}>
              <View
                style={[
                  styles.line,
                  i === 0 ? styles.lineHidden : i <= view.current ? styles.lineDone : styles.lineTodo,
                ]}
              />
              <View
                testID={`${testID}.segment.${i}`}
                style={[
                  styles.dot,
                  done ? styles.done : styles.todo,
                  done && fill ? { backgroundColor: fill, borderColor: fill } : null,
                ]}
              >
                <AppText
                  variant="caption"
                  weight="semibold"
                  color={done ? 'brandForeground' : 'mutedForeground'}
                  maxFontSizeMultiplier={1}
                  style={styles.number}
                >
                  {String(i + 1)}
                </AppText>
              </View>
              <View
                style={[
                  styles.line,
                  last ? styles.lineHidden : i < view.current ? styles.lineDone : styles.lineTodo,
                ]}
              />
            </View>
            <AppText
              variant="caption"
              weight="medium"
              color={done ? 'foreground' : 'mutedForeground'}
              align="center"
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              // 320 pt / large text: shrink a little to fit the column rather than "Review…" (phone, 2026-12-20).
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={styles.name}
            >
              {SHORT_NAMES[i]}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  step: { flex: 1, alignItems: 'center', gap: spacing['0.5'] },
  track: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  done: { backgroundColor: colors.brand, borderColor: colors.brand },
  // Website "border bg-surface text-muted-foreground": the number (muted, 6:1) carries the state, not the edge.
  todo: { backgroundColor: colors.surface, borderColor: colors.border },
  number: { fontSize: 10, lineHeight: 12 },
  line: { flex: 1, height: 2 },
  lineHidden: { backgroundColor: 'transparent' },
  name: { fontSize: 10, lineHeight: 13 },
  lineDone: { backgroundColor: colors.brand },
  lineTodo: { backgroundColor: colors.border },
  box: {
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['2'],
  },
  boxDanger: { backgroundColor: colors.destructiveSoft, borderColor: colors.destructiveEdge },
  boxMuted: { backgroundColor: colors.muted, borderColor: colors.border },
});
