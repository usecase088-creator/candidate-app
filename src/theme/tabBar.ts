// Size of the bottom tab bar. React Navigation makes it 49 dp (plus the bottom safe area) for the normal 11 pt label;
// the labels here grow with the phone's font size up to TAB_LABEL_MAX_SCALE, so the bar gets the extra room.
export const TAB_LABEL_SIZE = 11;
/** The labels grow at most this much (maxFontSizeMultiplier on the label), so 4 tabs still fit at 320 pt. */
export const TAB_LABEL_MAX_SCALE = 1.3;

const DEFAULT_HEIGHT = 49;
/** Extra height per label point of growth: line height plus the gap between icon and label (set on the phone). */
const EXTRA_PER_POINT = 3;

/** Room under the labels on phones that report no bottom safe area (gesture bar hidden): they sat 3 dp from the glass. */
export const MIN_BOTTOM_ROOM = 8;

export const tabBarBottomRoom = (bottomInset: number) => Math.max(bottomInset, MIN_BOTTOM_ROOM);

export function tabBarHeight(fontScale: number, bottomInset: number): number {
  const scale = Math.min(Math.max(fontScale, 1), TAB_LABEL_MAX_SCALE);
  const grown = TAB_LABEL_SIZE * (scale - 1);
  return DEFAULT_HEIGHT + Math.ceil(grown * EXTRA_PER_POINT) + tabBarBottomRoom(bottomInset);
}

/**
 * Drawn width of "Applications", the longest label, at 11 pt Inter Medium (measured: about 69 pt), with a margin: at
 * 320 pt a 1.08 cap still cut it to "Applicatio…" on the phone (round 2, x06).
 */
const LONGEST_LABEL_WIDTH = 72;
const TAB_COUNT = 4;
/** Room the tab item keeps on each side of its label (the item's own inset; 2 was too little on the phone). */
const LABEL_SIDE_ROOM = 6;

/**
 * The one font-scale cap for all four tab labels: as much as TAB_LABEL_MAX_SCALE, but no more than "Applications"
 * can grow and still fit its quarter of the screen. Same size for every label (client review 2026-12-12).
 */
export function tabLabelScale(windowWidth: number): number {
  const fits = (windowWidth / TAB_COUNT - 2 * LABEL_SIDE_ROOM) / LONGEST_LABEL_WIDTH;
  return Math.min(TAB_LABEL_MAX_SCALE, Math.max(1, Math.floor(fits * 100) / 100));
}
