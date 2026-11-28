import { describe, expect, it } from 'vitest';
import { Hct, SchemeTonalSpot, argbFromHex, hexFromArgb } from '@material/material-color-utilities';
import {
  SYSTEM_PALETTE_NAMES,
  SYSTEM_SHADE_TONES,
  deriveDynamicColorRoles,
  parseSystemPalettes,
  renderDynamicColorCss,
} from './dynamicColor';
import type { SystemPalettes } from './dynamicColor';
import { generateM3ColorRoles } from './m3Tokens';

const SEED = '#3b82f6';

/** What Android would report for a wallpaper whose TonalSpot source colour is `seed`. */
function systemPalettesFor(seed: string): SystemPalettes {
  const scheme = new SchemeTonalSpot(Hct.fromInt(argbFromHex(seed)), false, 0);
  const sources = {
    accent1: scheme.primaryPalette,
    accent2: scheme.secondaryPalette,
    accent3: scheme.tertiaryPalette,
    neutral1: scheme.neutralPalette,
    neutral2: scheme.neutralVariantPalette,
  };
  return Object.fromEntries(
    SYSTEM_PALETTE_NAMES.map((name) => [
      name,
      Object.fromEntries(
        Object.entries(SYSTEM_SHADE_TONES).map(([shade, tone]) => [shade, hexFromArgb(sources[name].tone(tone))]),
      ),
    ]),
  ) as SystemPalettes;
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Distinct, recognisable colour per palette + shade. */
function taggedPalettes(): SystemPalettes {
  return Object.fromEntries(
    SYSTEM_PALETTE_NAMES.map((name, p) => [
      name,
      Object.fromEntries(
        Object.keys(SYSTEM_SHADE_TONES).map((shade, s) => [shade, `#0${p}00${s.toString(16).padStart(2, '0')}`]),
      ),
    ]),
  ) as SystemPalettes;
}

describe('deriveDynamicColorRoles', () => {
  it('takes system shades verbatim from the right palette', () => {
    const palettes = taggedPalettes();
    const light = deriveDynamicColorRoles(palettes, false);
    const dark = deriveDynamicColorRoles(palettes, true);
    expect(light.primary).toBe(palettes.accent1['600']);
    expect(dark.primary).toBe(palettes.accent1['200']);
    expect(light['secondary-container']).toBe(palettes.accent2['100']);
    expect(dark['on-tertiary']).toBe(palettes.accent3['800']);
    expect(light['on-surface']).toBe(palettes.neutral1['900']);
    expect(light['on-surface-variant']).toBe(palettes.neutral2['700']);
    expect(dark.outline).toBe(palettes.neutral2['400']);
  });

  it.each([false, true])('matches the M3 TonalSpot scheme of the same colour (dark: %s)', (isDark) => {
    const roles = deriveDynamicColorRoles(systemPalettesFor(SEED), isDark);
    const expected = generateM3ColorRoles(SEED, isDark);
    for (const [name, hex] of Object.entries(roles)) {
      const want = expected[name as keyof typeof expected];
      const off = Math.max(...channels(hex).map((c, i) => Math.abs(c - channels(want)[i])));
      expect(off, `${name}: ${hex} vs ${want}`).toBeLessThanOrEqual(3);
    }
  });

  it('covers every role except the error ones', () => {
    const roles = Object.keys(deriveDynamicColorRoles(systemPalettesFor(SEED), false));
    const missing = Object.keys(generateM3ColorRoles(SEED, false)).filter((r) => !roles.includes(r));
    expect(missing.sort()).toEqual(['error', 'error-container', 'on-error', 'on-error-container']);
  });
});

describe('parseSystemPalettes', () => {
  it('accepts a complete payload', () => {
    const palettes = taggedPalettes();
    expect(parseSystemPalettes(palettes)).toBe(palettes);
  });

  it('rejects null (below Android 12), partial and malformed payloads', () => {
    const missing = taggedPalettes();
    delete missing.neutral2['1000'];
    const malformed = taggedPalettes();
    malformed.accent1['0'] = 'red; } body { display: none';
    for (const bad of [null, undefined, {}, missing, malformed]) {
      expect(parseSystemPalettes(bad)).toBeNull();
    }
  });
});

describe('renderDynamicColorCss', () => {
  it('overrides light, system-dark and explicit-dark selectors', () => {
    const palettes = taggedPalettes();
    const [light, media, dark] = renderDynamicColorCss(palettes).split('\n');
    expect(light).toContain(':root:root.light');
    expect(light).toContain(`--md-sys-color-primary: ${palettes.accent1['600']};`);
    expect(media).toContain('prefers-color-scheme: dark');
    expect(media).toContain(`--md-sys-color-primary: ${palettes.accent1['200']};`);
    expect(dark).toContain(':root:root.dark');
    expect(dark).toContain(`--md-sys-color-primary: ${palettes.accent1['200']};`);
    expect(light).not.toContain('--md-sys-color-error:');
  });
});
