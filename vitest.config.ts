/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

type Platform = 'ios' | 'web' | 'desktop' | 'android';

const PLATFORM_FALLBACKS: Record<Platform, Platform[]> = {
  ios: ['ios'],
  web: ['web'],
  desktop: ['desktop', 'web'],
  android: ['android', 'ios', 'web'],
};

const CSS_FALLBACKS: Record<Platform, Platform[]> = {
  ios: ['ios'],
  web: ['web'],
  desktop: ['desktop', 'web'],
  android: ['android', 'web'],
};

function platformResolvePlugin(platform: Platform) {
  const pickFromChain = (
    importer: string | undefined,
    chain: Platform[],
    makeCandidates: (p: Platform) => string[],
  ): Platform => {
    if (chain.length <= 1 || !importer) return chain[0];
    const dir = path.dirname(importer);
    for (const candidatePlatform of chain) {
      if (makeCandidates(candidatePlatform).some((c) => fs.existsSync(path.resolve(dir, c)))) {
        return candidatePlatform;
      }
    }
    return chain[chain.length - 1];
  };
  return {
    name: 'platform-resolve',
    enforce: 'pre' as const,
    resolveId(source: string, importer?: string) {
      if (source.endsWith('.platform')) {
        const p = pickFromChain(importer, PLATFORM_FALLBACKS[platform], (cand) => [
          source.replace('.platform', `.${cand}.tsx`),
          source.replace('.platform', `.${cand}.ts`),
        ]);
        return this.resolve(source.replace('.platform', `.${p}`), importer, { skipSelf: true });
      }
      if (source.endsWith('index.css')) {
        const p = pickFromChain(importer, CSS_FALLBACKS[platform], (cand) => [
          source.replace('index.css', `index.${cand}.css`),
        ]);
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
