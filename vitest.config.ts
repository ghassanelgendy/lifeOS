/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

type Platform = 'ios' | 'web' | 'pake' | 'android';

// Platforms that fall back to the web variant when no platform-specific file exists.
// iOS deliberately does NOT fall back (an ios build missing a .ios file must fail loudly).
const FALLBACK_TO_WEB = new Set(['pake', 'android']);

function platformResolvePlugin(platform: Platform) {
  const pick = (importer: string | undefined, candidates: string[]): Platform => {
    if (!FALLBACK_TO_WEB.has(platform) || !importer) return platform;
    const dir = path.dirname(importer);
    return candidates.some((c) => fs.existsSync(path.resolve(dir, c))) ? platform : 'web';
  };
  return {
    name: 'platform-resolve',
    enforce: 'pre' as const,
    resolveId(source: string, importer?: string) {
      if (source.endsWith('.platform')) {
        const p = pick(importer, [
          source.replace('.platform', `.${platform}.tsx`),
          source.replace('.platform', `.${platform}.ts`),
        ]);
        return this.resolve(source.replace('.platform', `.${p}`), importer, { skipSelf: true });
      }
      if (source.endsWith('index.css')) {
        const p = pick(importer, [source.replace('index.css', `index.${platform}.css`)]);
        return this.resolve(source.replace('index.css', `index.${p}.css`), importer, { skipSelf: true });
      }
      return null;
    }
  };
}

export default defineConfig({
  plugins: [platformResolvePlugin('web'), react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
  },
});
