// Website routes/cv-preview.tsx + components/cv/CvDocument.tsx: the generated CV, "Download PDF", "Edit CV", and the two
// special cases (no CV yet, an uploaded CV document only). D33 #7 ("CV does not look like a CV"): the actions are compact
// buttons on top, then ONE sheet that reads as a printed CV: the website's navy gradient header (Doctor CV pill, name,
// title, summary, contact lines with icons, dark-glass registration box), the amber rule, the stat tiles, then the white
// paper with small uppercase ruled section headings and CV entries (role / organisation · city / dates on the right).
import { LinearGradient } from 'expo-linear-gradient';
import type { AndroidSymbol } from 'expo-symbols';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { type ReactNode, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { GlassView } from '@/components/ui/GlassView';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppText } from '@/components/ui/Text';
import { useAnnounce } from '@/components/ui/useAnnounce';
import { queryView } from '@/features/jobs/hooks/queryView';
import { isOpenableLink } from '@/features/jobs/logic/deadline';
import { useCandidateMe } from '@/features/profile/hooks/useCandidateMe';
import { colors, fontSizes, gradients, radius, shadows, spacing } from '@/theme/tokens';

import {
  buildCv,
  type Cv,
  type CvContactKind,
  type CvItem,
  type CvSection,
  type CvSectionKind,
} from './cvModel';
import { shareCvPdf } from './cvPdf';

type IconName = { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };
const icon = (ios: SFSymbol, android: AndroidSymbol): IconName => ({ ios, android, web: android });

const ICONS = {
  pdf: icon('arrow.down.doc', 'download'),
  document: icon('doc.text', 'description'),
  edit: icon('pencil', 'edit'),
  doctor: icon('stethoscope', 'stethoscope'),
};
const CONTACT_ICONS: Record<CvContactKind, IconName> = {
  email: icon('envelope', 'mail'),
  phone: icon('phone', 'call'),
  location: icon('mappin.and.ellipse', 'location_on'),
};
/** Website CVSection icons (lucide), nearest SF Symbol / Material Symbol. */
const SECTION_ICONS: Record<CvSectionKind, IconName> = {
  experience: icon('briefcase', 'work'),
  publications: icon('book', 'menu_book'),
  procedures: icon('stethoscope', 'stethoscope'),
  highlights: icon('rosette', 'military_tech'),
  registration: icon('checkmark.shield', 'verified_user'),
  education: icon('graduationcap', 'school'),
  skills: icon('sparkles', 'auto_awesome'),
  certifications: icon('checkmark.seal', 'verified'),
  systems: icon('desktopcomputer', 'computer'),
  languages: icon('globe', 'public'),
  availability: icon('calendar', 'calendar_month'),
};

/** Below this width the dates of an entry go under its title (320-pt phones). */
const NARROW_WIDTH = 360;
/** Website section labels: 11 px, 600, uppercase, tracking 0.12em. */
const SECTION_TRACKING = fontSizes.xs.fontSize * 0.12;
/** Website metric / research labels: 10 px uppercase, tracking ~0.06em. */
const LABEL_TRACKING = fontSizes.xs.fontSize * 0.06;

export function CvPreviewScreen() {
  const router = useRouter();
  const query = useCandidateMe();
  const view = queryView(query);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  useAnnounce(error);
  const me = query.data;
  const profile = (me?.profile ?? null) as Record<string, unknown> | null;
  const build = () => router.push('/profile-builder');
  const openDocument = () => {
    if (me?.cvUrl && isOpenableLink(me.cvUrl)) void WebBrowser.openBrowserAsync(me.cvUrl);
  };

  async function download() {
    if (!profile || busy) return;
    setError(undefined);
    setBusy(true);
    const result = await shareCvPdf(profile);
    setBusy(false);
    if (!result.ok) {
      setError(
        result.reason === 'unavailable'
          ? 'Sharing is not available on this phone.'
          : 'Could not make the PDF. Please try again.',
      );
    }
  }

  const uploadedOnly = (
    <Centered
      title="You've uploaded a CV"
      note={`Your CV document ${me?.uploadedCvName ?? ''} has been uploaded and will be sent with your applications.`}
    >
      {me?.cvUrl ? <Button testID="cv.document" label="Download Document" onPress={openDocument} /> : null}
      <Button testID="cv.build" label="Switch to Form CV" variant="outline" onPress={build} />
    </Centered>
  );

  let body;
  if (view === 'loading') {
    body = (
      <View testID="cv.loading" accessible accessibilityLabel="Loading" style={styles.padded}>
        <Skeleton width="100%" height={44} radius={radius.md} />
        <Skeleton width="100%" height={260} radius={radius.card} />
        <Skeleton width="100%" height={180} radius={radius.card} />
      </View>
    );
  } else if (view === 'error' || view === 'offline') {
    body = (
      <ErrorState
        testID="cv.loadError"
        message={view === 'offline' ? "You're offline." : 'We could not load your CV.'}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  } else if (!profile) {
    body =
      me?.cvSource === 'upload' && me.uploadedCvName ? (
        uploadedOnly
      ) : (
        <Centered
          title="No CV yet"
          note="Your ApronHanger CV is generated from the form. Fill it once and it'll be ready for every Quick Apply."
        >
          <Button testID="cv.build" label="Build my CV" onPress={build} />
        </Centered>
      );
  } else if (
    me?.cvSource === 'upload' &&
    isEmptyList(profile.experience) &&
    isEmptyList(profile.qualifications)
  ) {
    // Website: an uploaded CV with no experience and no education is shown as the uploaded document.
    body = uploadedOnly;
  } else {
    const cv = buildCv(profile);
    body = (
      <>
        {/* Website order: Attached Document, Edit CV (outline), Download PDF (the filled one). */}
        <View testID="cv.actions" style={styles.actions}>
          <Button
            testID="cv.pdf"
            label="Download PDF"
            icon={ICONS.pdf}
            size="md"
            loading={busy}
            accessibilityLabel={busy ? 'Preparing…' : 'Download PDF'}
            onPress={() => void download()}
          />
          <View style={styles.actionRow}>
            {me?.cvUrl ? (
              <View style={styles.actionCell}>
                <Button
                  testID="cv.document"
                  label="Attached Document"
                  icon={ICONS.document}
                  variant="outline"
                  size="sm"
                  onPress={openDocument}
                />
              </View>
            ) : null}
            <View style={styles.actionCell}>
              <Button
                testID="cv.edit"
                label="Edit CV"
                icon={ICONS.edit}
                variant="outline"
                size="sm"
                onPress={build}
              />
            </View>
          </View>
        </View>
        {error ? (
          <AppText
            testID="cv.error"
            variant="secondary"
            color="errorText"
            accessibilityLiveRegion="polite"
            style={styles.error}
          >
            {error}
          </AppText>
        ) : null}
        <CvSheet cv={cv} />
      </>
    );
  }

  return (
    <Screen testID="cv.screen" scroll padded={false}>
      {body}
      <View style={styles.bottom} />
    </Screen>
  );
}

/** The CV itself: one sheet with a soft paper shadow. */
function CvSheet({ cv }: { cv: Cv }) {
  return (
    <View testID="cv.sheet" style={styles.sheet}>
      <View style={styles.sheetClip}>
        <Header cv={cv} />
        <View testID="cv.header.accent" style={styles.accent} />
        {cv.metrics.length > 0 ? (
          <View testID="cv.metrics" style={styles.metrics}>
            {cv.metrics.map(([k, v]) => (
              <View key={k} testID={`cv.metric.${k}`} style={styles.metric}>
                <AppText
                  variant="caption"
                  weight="semibold"
                  color="mutedForeground"
                  numberOfLines={2}
                  style={styles.metricLabel}
                >
                  {k}
                </AppText>
                {/* A value, not a section: no header role (R3 a11y P3-4). */}
                <AppText variant="title" accessibilityRole="text" tabular numberOfLines={1}>
                  {v}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}
        <View testID="cv.paper" style={styles.paper}>
          {cv.sections.map((s) => (
            <Section key={s.kind} section={s} />
          ))}
        </View>
      </View>
    </View>
  );
}

function Header({ cv }: { cv: Cv }) {
  return (
    <View style={styles.header}>
      <LinearGradient
        testID="cv.header.gradient"
        colors={gradients.cv.colors}
        locations={gradients.cv.locations}
        // 135deg: top-left to bottom-right, as on the website.
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View testID="cv.badge" style={styles.badge}>
        <Icon name={ICONS.doctor} size={12} tintColor={colors.primaryForeground} />
        <AppText variant="caption" color="primaryForeground">
          Doctor CV
        </AppText>
      </View>
      <AppText testID="cv.name" variant="display" color="primaryForeground" numberOfLines={2}>
        {cv.name}
      </AppText>
      {cv.titleLine ? (
        <AppText color="primaryForegroundMuted" style={styles.titleLine}>
          {cv.titleLine}
        </AppText>
      ) : null}
      {cv.summary ? (
        <AppText color="primaryForegroundMuted" style={styles.summary}>
          {cv.summary}
        </AppText>
      ) : null}
      {cv.contactLines.length > 0 ? (
        <View style={styles.contacts}>
          {cv.contactLines.map(([kind, value]) => (
            <View key={kind} testID={`cv.contact.${kind}`} style={styles.contact}>
              <Icon
                testID={`cv.contact.${kind}.icon`}
                name={CONTACT_ICONS[kind]}
                size={13}
                tintColor={colors.primaryForegroundMuted}
              />
              <AppText variant="secondary" color="primaryForeground" style={styles.shrink}>
                {value}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
      {cv.credentials.length > 0 ? (
        <GlassView testID="cv.registration" tone="dark" style={styles.creds}>
          {cv.credentials.map(([k, v]) => (
            <View key={k} testID={`cv.credential.${k}`} style={styles.kv}>
              <AppText variant="secondary" color="primaryForegroundMuted">
                {k}
              </AppText>
              <AppText variant="secondary" weight="medium" color="primaryForeground" style={styles.kvValue}>
                {v}
              </AppText>
            </View>
          ))}
        </GlassView>
      ) : null}
    </View>
  );
}

function Section({ section: s }: { section: CvSection }) {
  const id = `cv.section.${s.kind}`;
  return (
    <View testID={id} style={styles.section}>
      <View style={styles.sectionHead}>
        <View style={styles.sectionIcon}>
          <Icon name={SECTION_ICONS[s.kind]} size={13} tintColor={colors.brand} />
        </View>
        <AppText
          testID={`${id}.title`}
          variant="caption"
          weight="semibold"
          color="primary"
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          {s.title}
        </AppText>
        <View testID={`${id}.rule`} style={styles.rule} />
      </View>
      {s.stats ? (
        <View style={styles.stats}>
          {s.stats.map(([k, v]) => (
            <View key={k} testID={`cv.stat.${k}`} style={styles.stat}>
              <AppText variant="heading" color="brandText" accessibilityRole="text" tabular numberOfLines={1}>
                {v}
              </AppText>
              <AppText variant="caption" color="mutedForeground" numberOfLines={1}>
                {k}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
      <SectionBody section={s} />
      {s.notes?.map((n) => (
        <AppText key={n} variant="secondary" color="mutedForeground">
          {n}
        </AppText>
      ))}
    </View>
  );
}

function SectionBody({ section: s }: { section: CvSection }) {
  const key = (i: number) => `cv.entry.${s.kind}.${i}`;
  switch (s.kind) {
    case 'procedures':
      return (
        <View style={styles.list}>
          {s.items.map((item, i) => (
            <View key={key(i)} testID={key(i)} style={styles.procedure}>
              <AppText variant="secondary" weight="medium" style={styles.flex}>
                {item.heading}
              </AppText>
              <AppText variant="secondary" weight="semibold" color="brandText" tabular>
                {item.tag}
              </AppText>
            </View>
          ))}
        </View>
      );
    case 'registration':
      return (
        <View style={styles.box}>
          {s.items.map((item, i) => (
            <View key={key(i)} testID={key(i)} style={styles.kv}>
              <AppText variant="secondary" color="mutedForeground">
                {item.heading}
              </AppText>
              <AppText variant="secondary" weight="medium" style={styles.kvValue}>
                {item.tag}
              </AppText>
            </View>
          ))}
        </View>
      );
    case 'skills':
    case 'systems':
    case 'languages':
      return (
        <>
          {s.items.map((item, i) => (
            <Chips
              key={key(i)}
              items={item.chips}
              tone={s.kind === 'skills' ? 'soft' : 'outline'}
              prefix="cv.chip"
            />
          ))}
        </>
      );
    case 'availability':
      return (
        <View style={styles.list}>
          {s.items.map((item, i) =>
            item.heading ? (
              <AppText
                key={key(i)}
                testID={key(i)}
                // Website: the availability is text-xs font-medium, the rest 11-pt muted.
                variant="secondary"
                weight={i === 0 ? 'medium' : undefined}
                color={i === 0 ? 'foreground' : 'mutedForeground'}
              >
                {item.heading}
              </AppText>
            ) : (
              <Chips key={key(i)} items={item.chips} tone="outline" prefix="cv.chip" />
            ),
          )}
        </View>
      );
    default:
      return (
        <View style={styles.entries}>
          {s.items.map((item, i) => (
            <Entry key={key(i)} testID={key(i)} item={item} kind={s.kind} />
          ))}
        </View>
      );
  }
}

/** A CV entry: title with the dates on the right, organisation line, details, description, key procedures. */
function Entry({ testID, item, kind }: { testID: string; item: CvItem; kind: CvSectionKind }) {
  const { width, fontScale } = useWindowDimensions();
  // A narrow phone or a large font: the dates go under the title instead of squeezing it.
  const stacked = width < NARROW_WIDTH || fontScale > 1.3;
  const reference = kind === 'publications';
  // Website CvDocument side column: education and certifications are 12/600 titles with 11-pt muted lines.
  const compact = kind === 'education' || kind === 'certifications';
  const details = item.chips && item.chips.length > 0 ? item.chips.join(' · ') : '';
  // Round 3 review: website CvDocument experience is a bordered card with a shadow, a brand bar on the left, and
  // the dates as a small brand-soft pill under the role (on a phone it wraps there anyway), so the role keeps its width.
  if (kind === 'experience') {
    return (
      <View testID={testID} style={styles.jobCard}>
        <View testID={`${testID}.accent`} style={styles.jobAccent} />
        <AppText variant="rowTitle">{item.heading}</AppText>
        {item.sub ? (
          <AppText testID={`${testID}.sub`} variant="label" color="brandText">
            {item.sub}
          </AppText>
        ) : null}
        {item.tag ? (
          <View testID={`${testID}.datesPill`} style={styles.datesPill}>
            <AppText testID={`${testID}.dates`} variant="caption" weight="semibold" color="brandText" tabular>
              {item.tag}
            </AppText>
          </View>
        ) : null}
        {details ? (
          <AppText testID={`${testID}.details`} variant="secondary" color="mutedForeground">
            {details}
          </AppText>
        ) : null}
        {item.body ? (
          <AppText testID={`${testID}.body`} style={styles.entryBody}>
            {item.body}
          </AppText>
        ) : null}
        {item.keyChips && item.keyChips.length > 0 ? (
          <Chips items={item.keyChips} tone="dark" prefix="cv.key" />
        ) : null}
      </View>
    );
  }
  return (
    <View testID={testID} style={styles.entry}>
      <View style={[styles.entryHead, stacked && styles.entryHeadStacked]}>
        <AppText
          variant={compact ? 'secondary' : 'rowTitle'}
          weight={compact ? 'semibold' : undefined}
          style={stacked ? undefined : styles.flex}
        >
          {item.heading}
        </AppText>
        {item.tag ? (
          <AppText
            testID={`${testID}.dates`}
            variant="secondary"
            weight="medium"
            color="mutedForeground"
            tabular
            align={stacked ? 'left' : 'right'}
            style={stacked ? undefined : styles.entryTag}
          >
            {item.tag}
          </AppText>
        ) : null}
      </View>
      {item.sub ? (
        <AppText
          testID={`${testID}.sub`}
          variant={compact ? 'caption' : reference ? 'secondary' : 'label'}
          weight={compact ? 'regular' : undefined}
          color={reference || compact ? 'mutedForeground' : 'brandText'}
        >
          {item.sub}
        </AppText>
      ) : null}
      {details ? (
        <AppText testID={`${testID}.details`} variant="secondary" color="mutedForeground">
          {details}
        </AppText>
      ) : null}
      {item.body ? (
        <AppText
          testID={`${testID}.body`}
          variant={reference ? 'secondary' : 'body'}
          color={reference ? 'mutedForeground' : 'foreground'}
          style={styles.entryBody}
        >
          {item.body}
        </AppText>
      ) : null}
      {item.keyChips && item.keyChips.length > 0 ? (
        <Chips items={item.keyChips} tone="dark" prefix="cv.key" />
      ) : null}
    </View>
  );
}

const CHIP_TONES = {
  soft: { view: { backgroundColor: colors.brandSoft }, text: 'brandText' },
  outline: {
    view: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
    text: 'foreground',
  },
  dark: { view: { backgroundColor: colors.primary }, text: 'primaryForeground' },
} as const;

function Chips({ items, tone, prefix }: { items?: string[]; tone: keyof typeof CHIP_TONES; prefix: string }) {
  if (!items || items.length === 0) return null;
  const t = CHIP_TONES[tone];
  return (
    <View style={styles.chips}>
      {items.map((c) => (
        <View key={c} testID={`${prefix}.${c}`} accessibilityRole="text" style={[styles.chip, t.view]}>
          <AppText variant="caption" weight={tone === 'soft' ? 'semibold' : 'medium'} color={t.text}>
            {c}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function Centered({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <View style={styles.centered}>
      <View style={styles.emptyIcon}>
        <Icon name={ICONS.document} size={24} tintColor={colors.brand} />
      </View>
      <AppText variant="title" accessibilityRole="header" align="center">
        {title}
      </AppText>
      <AppText variant="body" color="mutedForeground" align="center">
        {note}
      </AppText>
      <View style={styles.ctas}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  padded: { padding: spacing['4'], gap: spacing['3'] },
  centered: {
    alignItems: 'center',
    gap: spacing['3'],
    paddingHorizontal: spacing['6'],
    paddingTop: spacing['12'],
  },
  emptyIcon: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.card,
    backgroundColor: colors.brandSoft,
  },
  ctas: { alignSelf: 'stretch', gap: spacing['2'], paddingTop: spacing['3'] },
  actions: { gap: spacing['2'], paddingHorizontal: spacing['4'], paddingTop: spacing['4'] },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'] },
  actionCell: { flexGrow: 1 },
  error: { paddingHorizontal: spacing['4'], paddingTop: spacing['2'] },
  sheet: {
    marginTop: spacing['4'],
    marginHorizontal: spacing['4'],
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    boxShadow: shadows.pop,
  },
  sheetClip: { borderRadius: radius.card, overflow: 'hidden' },
  header: {
    gap: spacing['1'],
    paddingHorizontal: spacing['5'],
    paddingTop: spacing['5'],
    paddingBottom: spacing['6'],
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing['1'],
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['1'],
    marginBottom: spacing['3'],
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.primaryForegroundTint,
    backgroundColor: colors.primaryForegroundTint,
  },
  titleLine: { paddingTop: spacing['0.5'] },
  summary: { paddingTop: spacing['3'] },
  contacts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing['4'],
    rowGap: spacing['2'],
    paddingTop: spacing['4'],
  },
  contact: { flexDirection: 'row', alignItems: 'center', gap: spacing['1'], maxWidth: '100%' },
  creds: { marginTop: spacing['5'], padding: spacing['4'], gap: spacing['2'], boxShadow: 'none' },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing['4'] },
  kvValue: { flexShrink: 1, textAlign: 'right' },
  accent: { height: 4, backgroundColor: colors.warning },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['2'],
    padding: spacing['4'],
    backgroundColor: colors.surface2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  metric: {
    flexGrow: 1,
    flexBasis: '40%',
    gap: spacing['1'],
    // Tiles in a row share one height; the value sits at the bottom so a 2-line label does not drop it.
    justifyContent: 'space-between',
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['3'],
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.soft,
  },
  metricLabel: { fontSize: 10, lineHeight: 13, textTransform: 'uppercase', letterSpacing: LABEL_TRACKING },
  paper: {
    gap: spacing['8'],
    paddingHorizontal: spacing['5'],
    paddingTop: spacing['6'],
    paddingBottom: spacing['8'],
  },
  section: { gap: spacing['3'] },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  sectionIcon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.brandSoft,
  },
  sectionTitle: { flexShrink: 1, textTransform: 'uppercase', letterSpacing: SECTION_TRACKING },
  rule: { flex: 1, minWidth: spacing['4'], height: 1, backgroundColor: colors.separator },
  stats: { flexDirection: 'row', gap: spacing['2'] },
  stat: {
    flex: 1,
    gap: spacing['0.5'],
    padding: spacing['3'],
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface2,
  },
  list: { gap: spacing['2'] },
  entries: { gap: spacing['5'] },
  entry: { gap: spacing['1'] },
  jobCard: {
    gap: spacing['1'],
    padding: spacing['4'],
    paddingLeft: spacing['4'] + spacing['1'],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.soft,
    overflow: 'hidden',
  },
  jobAccent: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 4, backgroundColor: colors.brand },
  datesPill: {
    alignSelf: 'flex-start',
    marginTop: spacing['1'],
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['1'],
    borderRadius: radius.full,
    backgroundColor: colors.brandSoft,
  },
  entryHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing['3'] },
  entryHeadStacked: { flexDirection: 'column', gap: spacing['0.5'] },
  entryTag: { flexShrink: 0, maxWidth: '45%', paddingTop: spacing['0.5'] },
  entryBody: { paddingTop: spacing['1'] },
  procedure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['3'],
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['2'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface2,
  },
  box: {
    gap: spacing['2'],
    padding: spacing['3'],
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['1'] + spacing['0.5'],
    paddingTop: spacing['1'],
  },
  chip: { paddingHorizontal: spacing['2'], paddingVertical: spacing['1'], borderRadius: radius.full },
  bottom: { height: spacing['8'] },
});

/** Website: `!c.experience?.length` — missing or empty. */
function isEmptyList(v: unknown): boolean {
  return !Array.isArray(v) || v.length === 0;
}
