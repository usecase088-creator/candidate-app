// Design tokens from the candidate website (docs/reference/THEME.md, ../job/candidates/src/styles.css).
// Light theme only (D11). Components take colours, spacing, radius and fonts from here only (CLAUDE.md).

export const colors = {
  background: '#F7FBFD',
  surface: '#FFFFFF',
  surface2: '#F2F8FC',
  /** R2: tonal control fill (search fields, idle chips, stepper, secondary buttons); visible on `background`. */
  fill: '#E9EFF6',
  foreground: '#0A121F',
  /** Website body copy `text-foreground/80` on white (job page prose); 10:1 on white. */
  prose: '#3B414C',
  card: '#FFFFFF',
  navy: '#0D172F',
  primary: '#0D172F',
  primaryForeground: '#F7FBFD',
  /** One step darker navy: a primary button while the finger is down (client review 2026-12-21, button animations). */
  primaryPressed: '#070D1C',
  /** The white band that sweeps across a primary button (drawn at 18% opacity). */
  sheen: '#FFFFFF',
  /** R2: secondary text on the navy hero band (80% of primaryForeground; AA on every gradient stop). */
  primaryForegroundMuted: 'rgba(247,251,253,0.8)',
  /** Boxes and pills on navy (profile builder CV preview; website primary-foreground/10-15). */
  primaryForegroundTint: 'rgba(247,251,253,0.12)',
  brand: '#326AD9',
  brandForeground: '#F7FBFD',
  brandSoft: '#E1F0FF',
  /** R3 a11y: blue TEXT on brand tints (brandSoft, fill, skySoft): `brand` is 4.31:1 there. `brand` stays for fills, borders, icons. */
  brandText: '#2A5BC4',
  /** Website profile page accent (routes/profile.tsx --ph-teal, -light, -border): timeline tiles, hospital, year. */
  profileAccent: '#1A56DB',
  profileAccentSoft: '#EEF4FF',
  profileAccentEdge: '#C7D9F8',
  secondary: '#EFF4FA',
  secondaryForeground: '#0D172F',
  muted: '#EFF4FA',
  mutedForeground: '#596475',
  accent: '#E1F0FF',
  accentForeground: '#0D172F',
  /** R3 a11y exception to the website red #E23439 (4.22:1 under the button label): same hue, AA 4.5:1 (D32 note). */
  destructive: '#C81E2A',
  destructiveForeground: '#F7FBFD',
  /** Error box background, close to the website's bg-destructive/10, light enough for D15 text to stay 4.5:1. */
  destructiveSoft: '#FDF2F2',
  /** Edge of the red closed box (website border-destructive/20 on white). */
  destructiveEdge: '#F4D2D4',
  /** D15: small error text. #E23439 fails AA for small text; same hue, darker. */
  errorText: '#D4212D',
  /** The website's --success is blue (THEME.md note ²). */
  success: '#398AD6',
  warning: '#DEA143',
  /** Amber text for "7 days or fewer left" (website #d97706 is 3.2:1 on white; this is 5.0:1, like D15). */
  warningText: '#B45309',
  /** Application status pills (website applicationStatus.ts: indigo, amber, emerald, sky at 15 percent on white). */
  indigoSoft: '#EBEBFD',
  indigoText: '#4338CA',
  amberSoft: '#FEF4E0',
  amberText: '#78350F',
  emeraldSoft: '#E6F8F1',
  emeraldText: '#047857',
  skySoft: '#E8F4FD',
  skyText: '#075985',
  /** Round 2 (website CandidateActionCard / applications Timeline): indigo-600 Accept, indigo-200 edges, indigo-900 title. */
  indigoSolid: '#4F46E5',
  indigoEdge: '#C7D2FE',
  /** Client review round 3: pill borders, the website's tone-500 at 30% over white (lib/applicationStatus.ts). */
  amberEdge: '#FCE2B6',
  emeraldEdge: '#B7EAD9',
  skyEdge: '#B7E4F8',
  brandEdge: '#C2D2F4',
  indigoTitle: '#312E81',
  /** Website Timeline: done "Documents" dot amber-600, done "Offer & Joining" dot emerald-600. */
  amberSolid: '#D97706',
  emeraldSolid: '#059669',
  /** Website outlined Decline: border red-200, text red-700 (6.5:1 on white). */
  destructiveOutlineEdge: '#FECACA',
  destructiveOutlineText: '#B91C1C',
  /** Client UI round (liquid heart): the saved-job heart. Warm red-pink, 3.8:1 on white (icon, not text: 3:1 is the bar). */
  heart: '#E5484D',
  heartSoft: '#FDECEC',
  border: '#D4DAE1',
  input: '#D4DAE1',
  ring: '#326AD9',
  /** Scrim behind toasts and sheets. */
  overlay: 'rgba(10,18,31,0.5)',
  /** D32: hairline between rows and under headers (replaces 1 px `border` on cards). */
  separator: '#E5E9EF',
  /** Input placeholders: R3 a11y raised to AA (4.5:1 on white, background and fill); real values use `foreground`. */
  placeholder: '#636D7F',
  /** R3 a11y: at-rest outline of inputs, pickers, OTP boxes, the unchecked checkbox and the switch off track (3:1, WCAG 1.4.11). */
  controlBorder: '#8A94A6',
  /** D32: "done" status (the website already uses emerald for application statuses; its blue --success stays on the web). */
  successSoft: '#E6F8F1',
  successText: '#047857',
  /** D33: the faint edge the website draws around white cards. */
  cardEdge: 'rgba(15,23,42,0.06)',
  /** Website gov-jobs.tsx authority tile: maroon Building2 on maroon at 6 % (rgba(107,23,36,0.06) on white). */
  govAuthority: '#6B1724',
  govAuthoritySoft: '#F8F1F2',
} as const;

export type ColorToken = keyof typeof colors;

/** D32: one radius family. sm = small controls, md = buttons / inputs / cards / panels, lg = sheets, full = pills and avatars. */
export const radius = { sm: 8, md: 12, card: 16, lg: 20, full: 9999 } as const;

/** 4-point scale (Tailwind units: 1 = 4 px). */
export const spacing = {
  '0.5': 2,
  '1': 4,
  '2': 8,
  '3': 12,
  '4': 16,
  '5': 20,
  '6': 24,
  '8': 32,
  '10': 40,
  '12': 48,
} as const;

/** Inter faces loaded in src/theme/fonts.ts. RN needs one family name per weight. */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const;

export type FontWeight = keyof typeof fonts;

/** D33 type ramp: the candidate website's sizes on a phone (UI-REDESIGN.md section 2b). Weight and colour carry the hierarchy. */
export const fontSizes = {
  /** Only for text inside a 36-pt ring (MatchRing small); never for reading text. */
  '2xs': { fontSize: 10, lineHeight: 12 },
  xs: { fontSize: 11, lineHeight: 14 },
  sm: { fontSize: 12, lineHeight: 16 },
  md: { fontSize: 13, lineHeight: 18 },
  base: { fontSize: 14, lineHeight: 20 },
  lg: { fontSize: 15, lineHeight: 20 },
  xl: { fontSize: 17, lineHeight: 22 },
  '2xl': { fontSize: 20, lineHeight: 26 },
  '3xl': { fontSize: 26, lineHeight: 32 },
  /** Client 2026-12-21: the Home hero headline only (a calm, bold banner; 2026-12-30 larger). */
  '4xl': { fontSize: 38, lineHeight: 42 },
} as const;

/** Large titles use tight tracking (website: -0.02em on h1-h4; Inter needs it from 20 pt up). */
export const headingLetterSpacing = (fontSize: number) => -0.02 * fontSize;

/** D32: initials tiles for hospitals without a logo (deterministic by name). Website hue family, AA text. */
export const logoTints = [
  { bg: '#E1F0FF', fg: '#1E4FB3' },
  { bg: '#EBEBFD', fg: '#4338CA' },
  { bg: '#E6F8F1', fg: '#047857' },
  { bg: '#FEF4E0', fg: '#78350F' },
  { bg: '#E8F4FD', fg: '#075985' },
  { bg: '#F3E8FF', fg: '#6B21A8' },
] as const;

/** D32 motion: short, ease-out, transform + opacity only. One spring for press feedback (no bounce). */
export const motion = {
  duration: { press: 120, enter: 220, exit: 180, step: 250 },
  pressScale: 0.97,
  pressOpacity: 0.9,
  spring: { damping: 15, stiffness: 300, mass: 1 },
  /** Android ripple over light surfaces. */
  ripple: 'rgba(10,18,31,0.08)',
} as const;

/** boxShadow strings (new architecture supports them on Android and iOS). */
export const shadows = {
  /** soft, card: one layer each, not the website's two (GPU time per frame while scrolling; tokens.test.ts). */
  soft: '0 1px 4px rgba(15,23,42,0.10)',
  card: '0 2px 8px rgba(15,23,42,0.09)',
  pop: '0 10px 40px -10px rgba(11,30,63,0.18)',
  /** D33: bottom action bars lift off the scrolling content (shadow cast upwards). */
  bar: '0 -6px 20px -8px rgba(15,23,42,0.14)',
  /** Website gov / international apply pills: a shadow tinted with the pill colour. */
  govApply: '0 2px 8px rgba(21,128,61,0.25)',
  intlApply: '0 2px 8px rgba(79,70,229,0.25)',
} as const;

/** D33 glass (website bg-white/80 + backdrop-blur over photos and gradients). iOS adds a real blur under `fill`. */
export const glass = {
  fill: 'rgba(255,255,255,0.78)',
  /** Stronger fill where Android has no blur behind it. */
  fillSolid: 'rgba(255,255,255,0.9)',
  border: 'rgba(255,255,255,0.7)',
  /** Glass on navy (dark bands, the CV header). */
  darkFill: 'rgba(247,251,253,0.12)',
  darkBorder: 'rgba(247,251,253,0.18)',
} as const;

/** D16. Website: 135deg linear gradient. */
export const gradients = {
  signup: { colors: ['#0D1936', '#1D54C1', '#203378', '#0D1936'], locations: [0, 0.45, 0.8, 1] },
  /** D33: website gov-jobs.tsx hero band (135deg). */
  gov: { colors: ['#0F172A', '#1C3A2E', '#14532D'], locations: [0, 0.5, 1] },
  /** D33: website foreign-jobs.tsx hero band (135deg). */
  intl: { colors: ['#0F172A', '#1E1B4B', '#3B0764'], locations: [0, 0.4, 1] },
  /** Website FilterSidebar header (135deg oklch(0.21 0.05 265) -> oklch(0.55 0.18 262)). */
  filters: { colors: ['#0F1A36', '#326AD9'], locations: [0, 1] },
  /** Website gov-jobs.tsx "View / Apply" pill (135deg #15803d -> #166534). */
  govApply: { colors: ['#15803D', '#166534'], locations: [0, 1] },
  /** Website foreign-jobs.tsx "Apply" pill (135deg #4f46e5 -> #6d28d9). */
  intlApply: { colors: ['#4F46E5', '#6D28D9'], locations: [0, 1] },
  /** D33 #7: the website CV header (CvDocument: oklch(0.19 0.045 265) -> oklch(0.29 0.07 260) 55% -> oklch(0.55 0.18 262)). */
  cv: { colors: ['#0A1328', '#152B4E', '#326AD9'], locations: [0, 0.55, 1] },
} as const;

/** Smallest comfortable touch target (Android 48 dp, iOS 44 pt). */
export const MIN_TOUCH = 48;

/** Drawn size of round icon buttons (bookmark, close, clear); `touchSlop(ICON_BUTTON)` brings the target to MIN_TOUCH. */
export const ICON_BUTTON = 44;

/** hitSlop that pads a control drawn `size` tall (or wide) up to MIN_TOUCH, without changing how it looks. */
export const touchSlop = (size: number) => Math.max(0, Math.ceil((MIN_TOUCH - size) / 2));

/**
 * The Home hero. Raj 2026-12-30, from the client's reference: one bright colour at the top melting straight down into
 * near-black (vertical), light ink, a dark search pill. White is AA on every stop; the soft ink from the third on.
 */
export const hero = {
  base: {
    colors: ['#2B66DC', '#1D4FC4', '#0F2F86', '#071540', '#05070D'],
    locations: [0, 0.2, 0.4, 0.57, 0.74],
  },
  /** The search pill on the black part, with a white arrow button. */
  searchFill: 'rgba(156,194,255,0.13)',
  searchBorder: 'rgba(156,194,255,0.30)',
  ink: '#FFFFFF',
  inkSoft: 'rgba(255,255,255,0.78)',
  /** The italic "curated" accent on navy (brand blue is too dark there). */
  accent: '#9CC2FF',
  chipFill: 'rgba(156,194,255,0.09)',
  chipBorder: 'rgba(156,194,255,0.18)',
  chipInkSoft: 'rgba(255,255,255,0.72)',
  chipDot: '#7FD1FF',
  /** Ticker edge mask (alpha only): chips fade in over the first and last 8% of the row. */
  tickerMask: { colors: ['rgba(0,0,0,0)', '#000000', '#000000', 'rgba(0,0,0,0)'], locations: [0, 0.08, 0.92, 1] },
  sweep: ['rgba(255,255,255,0)', 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0)'],
  /** Raj 2026-12-20: the heartbeat trace on the hero (HeroCanvas): bright core, its glow, and the faint full trace. */
  ecg: '#B8F1FF',
  ecgGlow: 'rgba(127,209,255,0.75)',
  ecgFaint: 'rgba(255,255,255,0.10)',
} as const;
