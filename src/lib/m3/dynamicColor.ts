import { Hct, argbFromHex, hexFromArgb } from '@material/material-color-utilities';
import { M3_COLOR_ROLES } from './m3Tokens';
import type { M3ColorRole } from './m3Tokens';

/**
 * Material You: Android 12+ system tonal palettes (the wallpaper colours) → M3 color roles.
 * Pure; src/lib/androidDynamicColor.ts fetches the palettes and applies the CSS.
 */

export const SYSTEM_PALETTE_NAMES = ['accent1', 'accent2', 'accent3', 'neutral1', 'neutral2'] as const;
export type SystemPaletteName = (typeof SYSTEM_PALETTE_NAMES)[number];

/** `android.R.color.system_<palette>_<shade>` → HCT tone. */
export const SYSTEM_SHADE_TONES = {
  0: 100, 10: 99, 50: 95, 100: 90, 200: 80, 300: 70, 400: 60,
  500: 50, 600: 40, 700: 30, 800: 20, 900: 10, 1000: 0,
} as const;

/** Each palette as shade → `#rrggbb`. */
export type SystemPalettes = Record<SystemPaletteName, Record<string, string>>;

/** Error colours are not part of the system palettes; they stay on the seed tokens. */
type DynamicRole = Exclude<M3ColorRole, 'error' | 'on-error' | 'error-container' | 'on-error-container'>;

/** Role → [palette, light tone, dark tone] (M3 baseline tone assignments). */
const ROLE_TONES: Record<DynamicRole, readonly [SystemPaletteName, number, number]> = {
  primary: ['accent1', 40, 80],
  'on-primary': ['accent1', 100, 20],
  'primary-container': ['accent1', 90, 30],
  'on-primary-container': ['accent1', 30, 90],
  'inverse-primary': ['accent1', 80, 40],
  'primary-fixed': ['accent1', 90, 90],
  'primary-fixed-dim': ['accent1', 80, 80],
  'on-primary-fixed': ['accent1', 10, 10],
  'on-primary-fixed-variant': ['accent1', 30, 30],
  secondary: ['accent2', 40, 80],
  'on-secondary': ['accent2', 100, 20],
  'secondary-container': ['accent2', 90, 30],
  'on-secondary-container': ['accent2', 30, 90],
  'secondary-fixed': ['accent2', 90, 90],
  'secondary-fixed-dim': ['accent2', 80, 80],
  'on-secondary-fixed': ['accent2', 10, 10],
  'on-secondary-fixed-variant': ['accent2', 30, 30],
  tertiary: ['accent3', 40, 80],
  'on-tertiary': ['accent3', 100, 20],
  'tertiary-container': ['accent3', 90, 30],
  'on-tertiary-container': ['accent3', 30, 90],
  'tertiary-fixed': ['accent3', 90, 90],
  'tertiary-fixed-dim': ['accent3', 80, 80],
  'on-tertiary-fixed': ['accent3', 10, 10],
  'on-tertiary-fixed-variant': ['accent3', 30, 30],
  background: ['neutral1', 98, 6],
  'on-background': ['neutral1', 10, 90],
  surface: ['neutral1', 98, 6],
  'on-surface': ['neutral1', 10, 90],
  'surface-variant': ['neutral2', 90, 30],
  'on-surface-variant': ['neutral2', 30, 80],
  'surface-dim': ['neutral1', 87, 6],
  'surface-bright': ['neutral1', 98, 24],
  'surface-container-lowest': ['neutral1', 100, 4],
  'surface-container-low': ['neutral1', 96, 10],
  'surface-container': ['neutral1', 94, 12],
  'surface-container-high': ['neutral1', 92, 17],
  'surface-container-highest': ['neutral1', 90, 22],
  'surface-tint': ['accent1', 40, 80],
  'inverse-surface': ['neutral1', 20, 90],
  'inverse-on-surface': ['neutral1', 95, 20],
  outline: ['neutral2', 50, 60],
  'outline-variant': ['neutral2', 80, 30],
  shadow: ['neutral1', 0, 0],
  scrim: ['neutral1', 0, 0],
};

/** Validates the native payload; null unless every shade of every palette is a `#rrggbb` string. */
export function parseSystemPalettes(value: unknown): SystemPalettes | null {
  if (typeof value !== 'object' || value === null) return null;
  const input = value as Record<string, Record<string, unknown> | undefined>;
  for (const name of SYSTEM_PALETTE_NAMES) {
    for (const shade of Object.keys(SYSTEM_SHADE_TONES)) {
      const hex = input[name]?.[shade];
      if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
    }
  }
  return value as SystemPalettes;
}

/**
 * The colour at `tone`. System shades are used as-is; the tones M3 needs in between (surface
 * containers etc.) keep the hue and chroma of the nearest shade, ignoring the near-white and
 * near-black ones where chroma collapses.
 */
function paletteTone(palette: Record<string, string>, tone: number): string {
  const shades = Object.entries(SYSTEM_SHADE_TONES);
  const exact = shades.find(([, t]) => t === tone);
  if (exact) return palette[exact[0]].toLowerCase();
  const [shade] = shades
    .filter(([, t]) => t >= 10 && t <= 95)
    .reduce((best, next) => (Math.abs(next[1] - tone) < Math.abs(best[1] - tone) ? next : best));
  const ref = Hct.fromInt(argbFromHex(palette[shade]));
  return hexFromArgb(Hct.from(ref.hue, ref.chroma, tone).toInt());
}

/** Every non-error role for one theme. */
export function deriveDynamicColorRoles(palettes: SystemPalettes, isDark: boolean): Record<DynamicRole, string> {
  const roles = {} as Record<DynamicRole, string>;
  for (const role of Object.keys(ROLE_TONES) as DynamicRole[]) {
    const [palette, light, dark] = ROLE_TONES[role];
    roles[role] = paletteTone(palettes[palette], isDark ? dark : light);
  }
  return roles;
}

/**
 * A stylesheet that overrides `--md-sys-color-*` for both themes, so theme switches need no JS.
 * Same selectors as styles/m3-tokens.css, with `:root:root` to outrank them.
 */
export function renderDynamicColorCss(palettes: SystemPalettes): string {
  const block = (isDark: boolean) => {
    const roles: Partial<Record<M3ColorRole, string>> = deriveDynamicColorRoles(palettes, isDark);
    return M3_COLOR_ROLES.flatMap(([name]) =>
      roles[name] ? [`--md-sys-color-${name}: ${roles[name]};`] : [],
    ).join(' ');
  };
  const dark = block(true);
  return [
    `:root:root, :root:root.light { ${block(false)} }`,
    `@media (prefers-color-scheme: dark) { :root:root:not(.light) { ${dark} } }`,
    `:root:root.dark, :root:root .dark { ${dark} }`,
  ].join('\n');
}
