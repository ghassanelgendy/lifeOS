/** Android app: the text size and typeface choices in Settings › Appearance. */
export const APP_FONT_SCALES = [85, 100, 115, 130] as const;

export const APP_FONT_FAMILIES = {
  default: { label: 'Cairo (default)', stack: null },
  system: { label: 'System', stack: 'system-ui, sans-serif' },
  serif: { label: 'Serif', stack: "'Noto Serif', 'Noto Naskh Arabic', serif" },
  amiri: { label: 'Amiri', stack: "'Amiri', serif" },
} as const;

export type AppFontFamily = keyof typeof APP_FONT_FAMILIES;

/** The CSS font stack to force on the app, or null to keep the stylesheet's own fonts. */
export function appFontStack(family: string): string | null {
  return APP_FONT_FAMILIES[family as AppFontFamily]?.stack ?? null;
}
