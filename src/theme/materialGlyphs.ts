// Material Symbols codepoints for the icons the app draws on Android and web (Icon.android.tsx), taken from
// expo-symbols' own table (build/android/symbols.json). Kept here so an icon is drawn synchronously, in the same
// frame as the rest of the screen: expo-symbols' SymbolView renders an empty box for a frame while it awaits the
// font (client 2026-12-21: the bell and empty-state icons popped in late after a tab switch).
// materialGlyphs.test.ts checks every entry against expo-symbols and that every icon the app names is here; when it
// fails, add the missing name and codepoint (node -e "console.log(require('expo-symbols/build/android/symbols.json').NAME.toString(16))").
import type { AndroidSymbol } from 'expo-symbols';

export const MATERIAL_GLYPHS = {
  account_balance: 0xe84f,
  account_circle: 0xe853,
  add: 0xe145,
  apartment: 0xea40,
  arrow_back: 0xe5c4,
  arrow_forward: 0xe5c8,
  article: 0xef42,
  attach_file: 0xe226,
  auto_awesome: 0xe65f,
  badge: 0xea67,
  bolt: 0xea0b,
  business: 0xe0af,
  calendar_month: 0xebcc,
  calendar_today: 0xe935,
  call: 0xe0b0,
  cancel: 0xe5c9,
  celebration: 0xea65,
  check: 0xe5ca,
  check_circle: 0xe86c,
  chevron_left: 0xe5cb,
  chevron_right: 0xe5cc,
  close: 0xe5cd,
  delete: 0xe872,
  description: 0xe873,
  drafts: 0xe151,
  edit: 0xe3c9,
  error: 0xe000,
  event: 0xe878,
  expand_less: 0xe5ce,
  expand_more: 0xe5cf,
  favorite: 0xe87d,
  folder: 0xe2c7,
  handshake: 0xebcb,
  history: 0xe889,
  home: 0xe88a,
  image: 0xe3f4,
  inbox: 0xe156,
  info: 0xe88e,
  key: 0xe73c,
  link: 0xe157,
  link_off: 0xe16f,
  location_on: 0xe0c8,
  lock: 0xe897,
  logout: 0xe9ba,
  mail: 0xe158,
  medical_services: 0xf109,
  menu: 0xe5d2,
  notifications: 0xe7f4,
  notifications_active: 0xe7f7,
  notifications_off: 0xe7f6,
  open_in_new: 0xe89e,
  payments: 0xef63,
  person: 0xe7fd,
  phone: 0xe0cd,
  photo_camera: 0xe412,
  picture_as_pdf: 0xe415,
  public: 0xe80b,
  radio_button_unchecked: 0xe836,
  remove: 0xe15b,
  schedule: 0xe8b5,
  search: 0xe8b6,
  settings: 0xe8b8,
  share: 0xe80d,
  shield: 0xe9e0,
  stethoscope: 0xf805,
  track_changes: 0xe8e1,
  tune: 0xe429,
  verified: 0xef76,
  verified_user: 0xe8e8,
  videocam: 0xe04b,
  visibility: 0xe8f4,
  visibility_off: 0xe8f5,
  warning: 0xe002,
  work: 0xe8f9,
} as const satisfies Partial<Record<AndroidSymbol, number>>;

export type MaterialGlyphName = keyof typeof MATERIAL_GLYPHS;

/** The glyph for a Material Symbol name, or null when the app has not listed it (Icon then falls back to SymbolView). */
export function materialGlyph(name: string): string | null {
  const code = (MATERIAL_GLYPHS as Record<string, number | undefined>)[name];
  return code === undefined ? null : String.fromCharCode(code);
}
