import {
  Hct,
  MaterialDynamicColors,
  SchemeTonalSpot,
  argbFromHex,
  hexFromArgb,
} from '@material/material-color-utilities';
import type { DynamicColor, DynamicScheme } from '@material/material-color-utilities';

/**
 * Material 3 design tokens for the Android app (DESIGN.md is the source).
 *
 * `scripts/android/gen-m3-tokens.mjs` calls `renderM3TokensCss` to write `src/styles/m3-tokens.css`.
 * The color roles come from Google's material-color-utilities (TonalSpot, Android's default), so a
 * later runtime dynamic-color step can reuse `generateM3ColorRoles` with the wallpaper seed.
 */

/** Every M3 color role, as `[css name, MaterialDynamicColors key]`. Palette key colors are excluded. */
export const M3_COLOR_ROLES = [
  ['primary', 'primary'],
  ['on-primary', 'onPrimary'],
  ['primary-container', 'primaryContainer'],
  ['on-primary-container', 'onPrimaryContainer'],
  ['inverse-primary', 'inversePrimary'],
  ['primary-fixed', 'primaryFixed'],
  ['primary-fixed-dim', 'primaryFixedDim'],
  ['on-primary-fixed', 'onPrimaryFixed'],
  ['on-primary-fixed-variant', 'onPrimaryFixedVariant'],
  ['secondary', 'secondary'],
  ['on-secondary', 'onSecondary'],
  ['secondary-container', 'secondaryContainer'],
  ['on-secondary-container', 'onSecondaryContainer'],
  ['secondary-fixed', 'secondaryFixed'],
  ['secondary-fixed-dim', 'secondaryFixedDim'],
  ['on-secondary-fixed', 'onSecondaryFixed'],
  ['on-secondary-fixed-variant', 'onSecondaryFixedVariant'],
  ['tertiary', 'tertiary'],
  ['on-tertiary', 'onTertiary'],
  ['tertiary-container', 'tertiaryContainer'],
  ['on-tertiary-container', 'onTertiaryContainer'],
  ['tertiary-fixed', 'tertiaryFixed'],
  ['tertiary-fixed-dim', 'tertiaryFixedDim'],
  ['on-tertiary-fixed', 'onTertiaryFixed'],
  ['on-tertiary-fixed-variant', 'onTertiaryFixedVariant'],
  ['error', 'error'],
  ['on-error', 'onError'],
  ['error-container', 'errorContainer'],
  ['on-error-container', 'onErrorContainer'],
  ['background', 'background'],
  ['on-background', 'onBackground'],
  ['surface', 'surface'],
  ['on-surface', 'onSurface'],
  ['surface-variant', 'surfaceVariant'],
  ['on-surface-variant', 'onSurfaceVariant'],
  ['surface-dim', 'surfaceDim'],
  ['surface-bright', 'surfaceBright'],
  ['surface-container-lowest', 'surfaceContainerLowest'],
  ['surface-container-low', 'surfaceContainerLow'],
  ['surface-container', 'surfaceContainer'],
  ['surface-container-high', 'surfaceContainerHigh'],
  ['surface-container-highest', 'surfaceContainerHighest'],
  ['surface-tint', 'surfaceTint'],
  ['inverse-surface', 'inverseSurface'],
  ['inverse-on-surface', 'inverseOnSurface'],
  ['outline', 'outline'],
  ['outline-variant', 'outlineVariant'],
  ['shadow', 'shadow'],
  ['scrim', 'scrim'],
] as const satisfies ReadonlyArray<readonly [string, keyof typeof MaterialDynamicColors]>;

export type M3ColorRole = (typeof M3_COLOR_ROLES)[number][0];
export type M3ColorRoles = Record<M3ColorRole, string>;

/** Pull the seed hex out of DESIGN.md's "Seed: brand blue `#3B82F6`" line. */
export function parseSeedFromDesign(markdown: string): string {
  const match = /Seed:[^`\n]*`(#[0-9a-fA-F]{6})`/.exec(markdown);
  if (!match) throw new Error('DESIGN.md: no "Seed: … `#rrggbb`" line found');
  return match[1].toLowerCase();
}

/** All color roles for one theme, as lowercase `#rrggbb`. */
export function generateM3ColorRoles(seedHex: string, isDark: boolean, contrastLevel = 0): M3ColorRoles {
  const scheme: DynamicScheme = new SchemeTonalSpot(Hct.fromInt(argbFromHex(seedHex)), isDark, contrastLevel);
  const roles = {} as M3ColorRoles;
  for (const [name, key] of M3_COLOR_ROLES) {
    const color = MaterialDynamicColors[key] as DynamicColor;
    roles[name] = hexFromArgb(color.getArgb(scheme));
  }
  return roles;
}

/** DESIGN.md › Typography: [token, size px, line height px, weight]. */
export const M3_TYPE_SCALE = [
  ['display-large', 57, 64, 400],
  ['display-medium', 45, 52, 400],
  ['display-small', 36, 44, 400],
  ['headline-large', 32, 40, 400],
  ['headline-medium', 28, 36, 400],
  ['headline-small', 24, 32, 400],
  ['title-large', 22, 28, 400],
  ['title-medium', 16, 24, 500],
  ['title-small', 14, 20, 500],
  ['body-large', 16, 24, 400],
  ['body-medium', 14, 20, 400],
  ['body-small', 12, 16, 400],
  ['label-large', 14, 20, 500],
  ['label-medium', 12, 16, 500],
  ['label-small', 11, 16, 500],
] as const;

/** M3 tracking (letter spacing, px) per type token. */
const M3_TRACKING: Record<(typeof M3_TYPE_SCALE)[number][0], number> = {
  'display-large': -0.25,
  'display-medium': 0,
  'display-small': 0,
  'headline-large': 0,
  'headline-medium': 0,
  'headline-small': 0,
  'title-large': 0,
  'title-medium': 0.15,
  'title-small': 0.1,
  'body-large': 0.5,
  'body-medium': 0.25,
  'body-small': 0.4,
  'label-large': 0.1,
  'label-medium': 0.5,
  'label-small': 0.5,
};

/** DESIGN.md › Shape (dp = CSS px in the WebView). */
export const M3_SHAPE = [
  ['none', '0px'],
  ['extra-small', '4px'],
  ['small', '8px'],
  ['medium', '12px'],
  ['large', '16px'],
  ['extra-large', '28px'],
  ['full', '9999px'],
] as const;

/** DESIGN.md › Motion: [token, easing, duration]. */
export const M3_MOTION = [
  ['emphasized', 'cubic-bezier(0.2, 0, 0, 1)', '500ms'],
  ['emphasized-decelerate', 'cubic-bezier(0.05, 0.7, 0.1, 1)', '400ms'],
  ['emphasized-accelerate', 'cubic-bezier(0.3, 0, 0.8, 0.15)', '200ms'],
  ['standard', 'cubic-bezier(0.2, 0, 0, 1)', '300ms'],
  ['standard-decelerate', 'cubic-bezier(0, 0, 0, 1)', '250ms'],
  ['standard-accelerate', 'cubic-bezier(0.3, 0, 1, 1)', '200ms'],
] as const;

const px = (n: number) => `${n / 16}rem`;

function colorBlock(roles: M3ColorRoles, indent: string): string {
  return M3_COLOR_ROLES.map(([name]) => `${indent}--md-sys-color-${name}: ${roles[name]};`).join('\n');
}

/** The full generated stylesheet. Deterministic for a given seed. */
export function renderM3TokensCss(seedHex: string): string {
  const light = generateM3ColorRoles(seedHex, false);
  const dark = generateM3ColorRoles(seedHex, true);

  const typeVars = M3_TYPE_SCALE.flatMap(([name, size, line, weight]) => [
    `  --md-sys-typescale-${name}-font: var(--md-ref-typeface-plain);`,
    `  --md-sys-typescale-${name}-size: ${px(size)};`,
    `  --md-sys-typescale-${name}-line-height: ${px(line)};`,
    `  --md-sys-typescale-${name}-weight: ${weight};`,
    `  --md-sys-typescale-${name}-tracking: ${px(M3_TRACKING[name])};`,
  ]).join('\n');
  const shapeVars = M3_SHAPE.map(([name, value]) => `  --md-sys-shape-corner-${name}: ${value};`).join('\n');
  const motionVars = M3_MOTION.flatMap(([name, easing, duration]) => [
    `  --md-sys-motion-easing-${name}: ${easing};`,
    `  --md-sys-motion-duration-${name}: ${duration};`,
  ]).join('\n');

  // Tailwind 4 mapping. Everything is namespaced `m3-` so no existing utility changes; `inline` makes
  // utilities reference the variables directly, so runtime dynamic color only has to override them.
  const themeColors = M3_COLOR_ROLES.map(([name]) => `  --color-m3-${name}: var(--md-sys-color-${name});`).join('\n');
  const themeText = M3_TYPE_SCALE.flatMap(([name]) => [
    `  --text-m3-${name}: var(--md-sys-typescale-${name}-size);`,
    `  --text-m3-${name}--line-height: var(--md-sys-typescale-${name}-line-height);`,
    `  --text-m3-${name}--font-weight: var(--md-sys-typescale-${name}-weight);`,
    `  --text-m3-${name}--letter-spacing: var(--md-sys-typescale-${name}-tracking);`,
  ]).join('\n');
  const themeRadius = M3_SHAPE.map(([name]) => `  --radius-m3-${name}: var(--md-sys-shape-corner-${name});`).join('\n');
  const themeEase = M3_MOTION.map(([name]) => `  --ease-m3-${name}: var(--md-sys-motion-easing-${name});`).join('\n');

  return `/*
 * GENERATED by scripts/android/gen-m3-tokens.mjs from DESIGN.md — do not edit by hand.
 * Seed ${seedHex}, scheme TonalSpot, @material/material-color-utilities.
 * Imported only by src/index.android.css (android mode).
 *
 * Theme selection: light by default; dark when the OS prefers dark and <html> is not \`.light\`;
 * an explicit \`.dark\` / \`.light\` class (the in-app theme setting) always wins.
 */

:root {
  --md-ref-typeface-plain: 'Cairo', sans-serif;
${typeVars}
${shapeVars}
${motionVars}
}

:root,
:root.light {
  color-scheme: light;
${colorBlock(light, '  ')}
}

@media (prefers-color-scheme: dark) {
  :root:not(.light) {
    color-scheme: dark;
${colorBlock(dark, '    ')}
  }
}

:root.dark,
.dark {
  color-scheme: dark;
${colorBlock(dark, '  ')}
}

@theme inline {
${themeColors}
${themeText}
${themeRadius}
${themeEase}
}
`;
}
