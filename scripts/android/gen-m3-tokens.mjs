#!/usr/bin/env node
// Generates src/styles/m3-tokens.css (Material 3 color roles light + dark, type scale, shape, motion,
// and the Tailwind 4 `@theme` mapping) from the seed in DESIGN.md.
//
//   node scripts/android/gen-m3-tokens.mjs          write the file
//   node scripts/android/gen-m3-tokens.mjs --check  exit 1 if the file is out of date
//
// The logic lives in src/lib/m3/m3Tokens.ts (shared with the snapshot test); Node 24 runs it via
// built-in type stripping.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSeedFromDesign, renderM3TokensCss } from '../../src/lib/m3/m3Tokens.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = resolve(root, 'src/styles/m3-tokens.css');
const seed = parseSeedFromDesign(readFileSync(resolve(root, 'DESIGN.md'), 'utf8'));
const css = renderM3TokensCss(seed);

if (process.argv.includes('--check')) {
  const current = existsSync(out) ? readFileSync(out, 'utf8') : '';
  if (current !== css) {
    console.error('src/styles/m3-tokens.css is out of date; run node scripts/android/gen-m3-tokens.mjs');
    process.exit(1);
  }
  console.log('m3-tokens.css is up to date');
} else {
  writeFileSync(out, css);
  console.log(`wrote ${out} (seed ${seed})`);
}
