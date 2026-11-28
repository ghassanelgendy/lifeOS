import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  M3_COLOR_ROLES,
  generateM3ColorRoles,
  parseSeedFromDesign,
  renderM3TokensCss,
} from './m3Tokens';

const root = resolve(__dirname, '../../..');
const design = readFileSync(resolve(root, 'DESIGN.md'), 'utf8');
const seed = parseSeedFromDesign(design);

/** The `| `--md-sys-color-x` | `#light` | `#dark` |` rows of DESIGN.md's color table. */
function designTable(): Record<string, { light: string; dark: string }> {
  const rows: Record<string, { light: string; dark: string }> = {};
  for (const m of design.matchAll(/\|\s*`--md-sys-color-([a-z-]+)`\s*\|\s*`(#[0-9a-f]{6})`\s*\|\s*`(#[0-9a-f]{6})`\s*\|/g)) {
    rows[m[1]] = { light: m[2], dark: m[3] };
  }
  return rows;
}

describe('m3Tokens', () => {
  it('reads the seed from DESIGN.md', () => {
    expect(seed).toBe('#3b82f6');
    expect(() => parseSeedFromDesign('no seed here')).toThrow();
  });

  it('generates every role for light and dark (snapshot)', () => {
    const light = generateM3ColorRoles(seed, false);
    const dark = generateM3ColorRoles(seed, true);
    expect(Object.keys(light)).toHaveLength(M3_COLOR_ROLES.length);
    for (const value of [...Object.values(light), ...Object.values(dark)]) {
      expect(value).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect({ light, dark }).toMatchSnapshot();
  });

  it('matches the color table in DESIGN.md', () => {
    const table = designTable();
    expect(Object.keys(table).length).toBeGreaterThan(25);
    const light = generateM3ColorRoles(seed, false) as Record<string, string>;
    const dark = generateM3ColorRoles(seed, true) as Record<string, string>;
    for (const [role, expected] of Object.entries(table)) {
      expect({ role, value: light[role] }).toEqual({ role, value: expected.light });
      expect({ role, value: dark[role] }).toEqual({ role, value: expected.dark });
    }
  });

  it('renders light, dark (media + class) and the Tailwind @theme mapping', () => {
    const css = renderM3TokensCss(seed);
    expect(css).toContain('@media (prefers-color-scheme: dark)');
    expect(css).toContain(':root.dark');
    expect(css).toContain('@theme inline {');
    expect(css).toContain('--color-m3-primary: var(--md-sys-color-primary);');
    expect(css).toContain('--text-m3-body-large: var(--md-sys-typescale-body-large-size);');
    expect(css).toContain('--md-sys-typescale-body-large-size: 1rem;');
    expect(css).toContain('--radius-m3-extra-large: var(--md-sys-shape-corner-extra-large);');
    expect(css).toContain('--md-sys-motion-easing-emphasized-decelerate: cubic-bezier(0.05, 0.7, 0.1, 1);');
    // Every role appears three times: light, dark media query, dark class.
    for (const [name] of M3_COLOR_ROLES) {
      expect(css.split(`--md-sys-color-${name}: #`).length - 1).toBe(3);
    }
  });

  // Keeps the committed stylesheet in sync with the generator. Regenerate with
  // `node scripts/android/gen-m3-tokens.mjs` (or `pnpm exec vitest run src/lib/m3 -u`).
  it('src/styles/m3-tokens.css is up to date', async () => {
    await expect(renderM3TokensCss(seed)).toMatchFileSnapshot('../../styles/m3-tokens.css');
  });
});
