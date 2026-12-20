// The five stages of an application on the details screen (website: Timeline in routes/applications.tsx).
// D32: a vertical timeline (node + rail per stage) with the website's last-update sentence under the current stage
// and the dates the data has. A rejection or a closed job stops the rail at a terminal node with the website sentence.
import { StyleSheet, View } from 'react-native';

import type { Application } from '@/api/schemas/applications';
import { Icon } from '@/components/ui/Icon';
import { AppText } from '@/components/ui/Text';
import { colors, radius, spacing } from '@/theme/tokens';

import { formatIndianDate, formatIstDateTime } from '../logic/interview';
import { lastUpdateText, statusTone, TIMELINE_STEPS, timelineStep, timelineView } from '../logic/status';
import { DONE_FILL } from './ProgressSegments';

const NODE = 16;
const HALO = 3;
const CHECK = { ios: 'checkmark', android: 'check', web: 'check' } as const;
const XMARK = { ios: 'xmark', android: 'close', web: 'close' } as const;

type NodeState = 'done' | 'current' | 'todo';
const SPOKEN_STATE: Record<NodeState, string> = {
  done: 'done',
  current: 'current stage',
  todo: 'not reached',
};

/**
 * The date lines of a stage, from the dates the application has (D36 item 19). The applied date is bare: the header
 * says "Applied". Labelled where a bare date would read as the time of the change (client review round 3).
 */
function stageDates(i: number, a: Application): string[] {
  const day = (iso: string | null | undefined) => (iso ? formatIndianDate(iso) || undefined : undefined);
  const lines: (string | undefined)[] = [];
  if (i === 0) lines.push(day(a.appliedOn));
  if (i === 1) lines.push(day(a.reviewedAt));
  if (i === 2) {
    const current = a.interviewDate ? formatIstDateTime(a.interviewDate) : '';
    if (current) lines.push(`Scheduled for ${current}`);
    // Review 2026-12-20 (bug #9): each earlier slot once, and never the current one (the backend history can repeat
    // a slot when an interview is moved back and forth).
    const seen = new Set<string>(current ? [current] : []);
    for (const slot of a.interviewHistory?.history ?? []) {
      const when = slot.interviewDate ? formatIstDateTime(slot.interviewDate) : '';
      if (!when || seen.has(when)) continue;
      seen.add(when);
      lines.push(`Moved from ${when}`);
    }
  }
  if (i === 4) {
    const sent = day(a.offerSentAt);
    if (sent) lines.push(`Offer sent ${sent}`);
    const joining = day(a.joiningDate);
    if (joining) lines.push(`Joining ${joining}`);
  }
  return lines.filter((l): l is string => Boolean(l));
}

export function VerticalTimeline({ testID, application: a }: { testID: string; application: Application }) {
  const view = timelineView(a.status);
  const current = view.kind === 'steps' ? view.current : timelineStep(a.status);
  // A closed application: the stages reached stay ticked, the rail then ends in the terminal node.
  const rows = view.kind === 'steps' ? TIMELINE_STEPS.length : current + 1;

  // R3 a11y P2-10: each stage is one element ("Interview, current stage, 30 Oct 2026, 7:30 pm. <last update>"); the
  // container label was ignored on iOS (not accessible) and said twice on Android.
  return (
    <View testID={testID} style={styles.list}>
      {TIMELINE_STEPS.slice(0, rows).map((name, i) => {
        const state: NodeState =
          view.kind === 'message' ? 'done' : i < current ? 'done' : i === current ? 'current' : 'todo';
        const dates = stageDates(i, a);
        const last = view.kind === 'steps' && i === rows - 1;
        const spoken = [name, SPOKEN_STATE[state], ...dates].join(', ');
        return (
          <View
            key={name}
            testID={`${testID}.row.${i}`}
            accessible
            accessibilityLabel={state === 'current' ? `${spoken}. ${lastUpdateText(a.status)}` : spoken}
            accessibilityState={{ selected: state === 'current', disabled: state === 'todo' }}
            style={[styles.row, !last && styles.rowStep]}
          >
            <View style={styles.spine}>
              <Node testID={`${testID}.node.${i}`} index={i} state={state} status={a.status} />
              {!last && (
                <View
                  testID={`${testID}.rail.${i}`}
                  style={[styles.rail, state === 'done' ? styles.railDone : styles.railTodo]}
                />
              )}
            </View>
            <View style={[styles.text, !last && styles.textGap]}>
              <AppText variant="label" color={state === 'todo' ? 'mutedForeground' : 'foreground'}>
                {name}
              </AppText>
              {dates.map((line, n) => (
                <AppText key={n} variant="secondary" color="mutedForeground" tabular>
                  {line}
                </AppText>
              ))}
              {state === 'current' ? (
                <AppText variant="secondary" color="mutedForeground">
                  {lastUpdateText(a.status)}
                </AppText>
              ) : null}
            </View>
          </View>
        );
      })}

      {view.kind === 'message' ? (
        <View
          testID={`${testID}.terminal`}
          accessible
          accessibilityLabel={[view.text, a.finalStatusNote].filter(Boolean).join('. ')}
          style={styles.row}
        >
          <View style={styles.spine}>
            <View
              style={[
                styles.node,
                view.tone === 'danger' ? styles.nodeTerminalDanger : styles.nodeTerminalMuted,
              ]}
            >
              <Icon name={XMARK} size={10} tintColor={colors.surface} />
            </View>
          </View>
          <View style={styles.text}>
            <AppText variant="label" color={view.tone === 'danger' ? 'errorText' : 'foreground'}>
              {view.text}
            </AppText>
            {a.finalStatusNote ? (
              <AppText variant="secondary" color="mutedForeground">
                {a.finalStatusNote}
              </AppText>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Round 2: the current node wears the status colour (indigo interview, amber documents, emerald offer) so it matches
 * the pill and the panel; other stages and the done nodes stay brand blue along the rail.
 */
const CURRENT_FILL: Partial<Record<ReturnType<typeof statusTone>, { fill: string; halo: string }>> = {
  indigo: { fill: colors.indigoSolid, halo: colors.indigoSoft },
  warning: { fill: colors.amberSolid, halo: colors.amberSoft },
  success: { fill: colors.emeraldSolid, halo: colors.emeraldSoft },
};

/** Done nodes match the list dots (brand, amber Documents, emerald Offer); the current one has a soft halo. */
function Node({
  testID,
  index,
  state,
  status,
}: {
  testID: string;
  index: number;
  state: NodeState;
  status: string;
}) {
  const doneFill = DONE_FILL[index];
  const tone = CURRENT_FILL[statusTone(status)];
  return (
    <View
      testID={testID}
      style={[
        styles.node,
        state === 'done' && styles.nodeDone,
        state === 'done' && doneFill ? { backgroundColor: doneFill } : null,
        state === 'current' && styles.nodeCurrent,
        state === 'current' && tone ? { backgroundColor: tone.fill, borderColor: tone.halo } : null,
        state === 'todo' && styles.nodeTodo,
      ]}
    >
      {state === 'done' ? <Icon name={CHECK} size={10} tintColor={colors.brandForeground} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {},
  row: { flexDirection: 'row', gap: spacing['3'] },
  // Every stage before the last is at least 40 pt, so the rail segments are even with or without a date line.
  rowStep: { minHeight: 40 },
  spine: { width: NODE, alignItems: 'center' },
  // Centred on the 20-pt first text line.
  node: {
    width: NODE,
    height: NODE,
    marginTop: 2,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeDone: { backgroundColor: colors.brand },
  nodeCurrent: { backgroundColor: colors.brand, borderWidth: HALO, borderColor: colors.brandSoft },
  // R3 a11y P3-7: a stage not reached is outlined at 3:1 (separator was 1.2:1).
  nodeTodo: { borderWidth: 1.5, borderColor: colors.controlBorder, backgroundColor: colors.surface },
  nodeTerminalDanger: { backgroundColor: colors.destructive },
  nodeTerminalMuted: { backgroundColor: colors.mutedForeground },
  // A 2-pt gap at each node keeps the rail reading as one continuous line.
  rail: { flex: 1, width: 2, marginVertical: 2, borderRadius: radius.full },
  railDone: { backgroundColor: colors.brand },
  railTodo: { backgroundColor: colors.separator },
  text: { flex: 1, gap: spacing['0.5'] },
  textGap: { paddingBottom: spacing['3'] },
});
