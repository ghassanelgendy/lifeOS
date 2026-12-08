import { defineConfig, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import legacy from '@vitejs/plugin-legacy'
import { VitePWA } from 'vite-plugin-pwa'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import fs from 'node:fs'
import path from 'node:path'

const isIos6Legacy = process.env.IOS6_LEGACY === '1'

// https://vite.dev/config/
type Platform = 'ios' | 'web' | 'desktop' | 'android';

// Fallback chains when a platform-specific `.platform` file does not exist.
// iOS deliberately has no fallback (an ios build missing a .ios file must fail loudly).
// Android prefers `.android` (Material 3 / native Android), then falls back to `.ios`
// (mobile-first touch/gesture/haptic layouts styled by index.android.css), then `.web`.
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

function platformResolvePlugin(platform: Platform): PluginOption {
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
    enforce: 'pre',
    resolveId(source, importer) {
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

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const platform: Platform =
    mode === 'ios' ? 'ios' : mode === 'desktop' ? 'desktop' : mode === 'android' ? 'android' : 'web';
  console.log(`[Vite Platform Build] Mode: ${mode} -> Target Platform: ${platform}`);

  return {
    base: '/',
    clearScreen: false,
    envPrefix: ['VITE_'],
    publicDir: 'public',
    optimizeDeps: {
      exclude: ['onnxruntime-web', '@tilawa/core'],
    },
    server: {
      port: 5173,
      strictPort: true,
      // Mirrors the `/tilawa` rewrite in vercel.json (Quran recitation model downloads).
      proxy: {
        '/tilawa': { target: 'https://tilawa.dev', changeOrigin: true, rewrite: (p: string) => p.replace(/^\/tilawa/, '/v1') },
      },
    },
    build: {
      // iOS WKWebView follows the OS version (deployment target iOS 16): transpile for Safari 16.
      target: isIos6Legacy ? 'es5' : platform === 'ios' ? ['es2022', 'safari16'] : 'es2022',
      minify: 'esbuild',
      sourcemap: false,
      rollupOptions: {
        input: 'index.html',
      },
    },
    plugins: (() => {
      const devApiProxyPlugin: PluginOption = {
        name: 'dev-api-proxy',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const requestUrl = req.url || '';
            const parsed = new URL(requestUrl, 'http://localhost');

            if (parsed.pathname === '/api/calendar/tasks') {
              try {
                const query: Record<string, string | string[]> = {};
                parsed.searchParams.forEach((value, key) => {
                  const existing = query[key];
                  if (Array.isArray(existing)) {
                    query[key] = [...existing, value];
                  } else if (existing) {
                    query[key] = [existing, value];
                  } else {
                    query[key] = value;
                  }
                });

                const apiRes = {
                  setHeader(name: string, value: number | string | readonly string[]) {
                    res.setHeader(name, value);
                    return apiRes;
                  },
                  status(code: number) {
                    res.statusCode = code;
                    return apiRes;
                  },
                  json(body: unknown) {
                    if (!res.headersSent) res.setHeader('Content-Type', 'application/json; charset=utf-8');
                    res.end(JSON.stringify(body));
                    return apiRes;
                  },
                  send(body: unknown) {
                    if (typeof body === 'string' || body instanceof Uint8Array) {
                      res.end(body);
                    } else {
                      if (!res.headersSent) res.setHeader('Content-Type', 'application/json; charset=utf-8');
                      res.end(JSON.stringify(body));
                    }
                    return apiRes;
                  },
                  end(body?: unknown) {
                    if (typeof body === 'string' || body instanceof Uint8Array || body === undefined) {
                      res.end(body);
                    } else {
                      res.end(JSON.stringify(body));
                    }
                    return apiRes;
                  },
                };

                const mod = await server.ssrLoadModule('./api/calendar/tasks.ts');
                const handler = mod.default;
                await handler(
                  { method: req.method, query, headers: req.headers } as VercelRequest,
                  apiRes as unknown as VercelResponse
                );
              } catch (err) {
                console.error('[dev-calendar-feed]', err);
                if (!res.headersSent) {
                  res.statusCode = 500;
                  res.setHeader('Content-Type', 'application/json; charset=utf-8');
                }
                res.end(JSON.stringify({ error: 'Feed unavailable' }));
              }
              return;
            }

            if (parsed.pathname === '/api/ai') {
              try {
                let bodyData = '';
                await new Promise((resolve) => {
                  req.on('data', chunk => {
                    bodyData += chunk;
                  });
                  req.on('end', () => {
                    resolve(null);
                  });
                });

                const parsedBody = bodyData ? JSON.parse(bodyData) : {};

                const apiRes = {
                  setHeader(name: string, value: number | string | readonly string[]) {
                    res.setHeader(name, value);
                    return apiRes;
                  },
                  status(code: number) {
                    res.statusCode = code;
                    return apiRes;
                  },
                  json(body: unknown) {
                    if (!res.headersSent) res.setHeader('Content-Type', 'application/json; charset=utf-8');
                    res.end(JSON.stringify(body));
                    return apiRes;
                  },
                  send(body: unknown) {
                    if (typeof body === 'string' || body instanceof Uint8Array) {
                      res.end(body);
                    } else {
                      if (!res.headersSent) res.setHeader('Content-Type', 'application/json; charset=utf-8');
                      res.end(JSON.stringify(body));
                    }
                    return apiRes;
                  },
                  end(body?: unknown) {
                    if (typeof body === 'string' || body instanceof Uint8Array || body === undefined) {
                      res.end(body);
                    } else {
                      res.end(JSON.stringify(body));
                    }
                    return apiRes;
                  },
                };

                const mod = await server.ssrLoadModule('./api/ai.ts');
                const handler = mod.default;
                await handler(
                  { method: req.method, headers: req.headers, body: parsedBody } as unknown as VercelRequest,
                  apiRes as unknown as VercelResponse
                );
              } catch (err) {
                console.error('[dev-ai-proxy]', err);
                if (!res.headersSent) {
                  res.statusCode = 500;
                  res.setHeader('Content-Type', 'application/json; charset=utf-8');
                }
                res.end(JSON.stringify({ error: 'AI Proxy unavailable' }));
              }
              return;
            }

            if (parsed.pathname !== '/api/proxy') {
              next();
              return;
            }

            if (req.method !== 'GET') {
              res.statusCode = 405;
              res.setHeader('Allow', 'GET');
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'Method not allowed' }));
              return;
            }

            const rawUrl = parsed.searchParams.get('url') || '';
            const normalizedUrl = rawUrl.trim().replace(/^webcal:\/\//i, 'https://');
            if (!normalizedUrl || (!normalizedUrl.startsWith('https://') && !normalizedUrl.startsWith('http://'))) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'Missing or invalid url' }));
              return;
            }

            try {
              const response = await fetch(normalizedUrl, {
                headers: {
                  'User-Agent': 'lifeOS/1.0',
                  Accept: 'text/calendar, text/plain, */*',
                },
                cache: 'no-store',
              });

              if (!response.ok) {
                res.statusCode = response.status;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ error: 'Upstream error' }));
                return;
              }

              const text = await response.text();
              res.statusCode = 200;
              res.setHeader('Content-Type', response.headers.get('Content-Type') || 'text/calendar; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store, no-cache, max-age=0, must-revalidate');
              res.setHeader('CDN-Cache-Control', 'no-store');
              res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
              res.setHeader('Pragma', 'no-cache');
              res.setHeader('Expires', '0');
              res.end(text);
            } catch (err) {
              console.error('[dev-api-proxy]', err);
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'Failed to fetch' }));
            }
          });
        },
      };

      // Only the project's own api/ folder: packages have `api/` folders too (@tauri-apps/api).
      const apiDir = `${path.resolve(import.meta.dirname, 'api').replace(/\\/g, '/')}/`;
      const isServerFile = (id: string) => {
        const n = id.replace(/\\/g, '/');
        return n.startsWith(apiDir) && (n.endsWith('.ts') || n.endsWith('.tsx'));
      };
      const ignoreApiPlugin: PluginOption = {
        name: 'ignore-api',
        enforce: 'pre',
        async resolveId(id, importer, options) {
          if (options?.ssr || !id.includes('/api/')) return null;
          const resolved = await this.resolve(id, importer, { skipSelf: true });
          return resolved && isServerFile(resolved.id) ? '\0virtual:api-stub' : null;
        },
        load(id, options) {
          if (options?.ssr) return null;
          return id === '\0virtual:api-stub' || isServerFile(id) ? 'export default {}' : null;
        },
        transform(_, id, options) {
          if (options?.ssr) return null;
          return isServerFile(id) ? { code: 'export default {}', map: null } : null;
        },
      };

      const basePlugins: PluginOption[] = [
        platformResolvePlugin(platform),
        devApiProxyPlugin,
        react(),
        ...(isIos6Legacy
          ? [
              legacy({
                // iOS 6 needs ES5 + lots of polyfills.
                targets: ['ios >= 6'],
                modernPolyfills: false,
                renderLegacyChunks: true,
              }),
            ]
          : []),
        // Exclude api/* (Vercel serverless) from Vite so esbuild never sees it (avoids "Invalid loader: ics")
        ignoreApiPlugin,
      ];

      // iOS 6 WebKit: no service workers; registerSW + modern SW can break or confuse old Safari.
      // Packaged apps load their files locally, so they have no use for a service worker.
      if (isIos6Legacy || platform === 'android' || platform === 'desktop') return basePlugins

      return [
        ...basePlugins,
        VitePWA({
          strategies: 'injectManifest',
          srcDir: 'src',
          filename: 'sw.ts',
          registerType: 'autoUpdate',
          manifest: false,
          injectManifest: {
            globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
            globIgnores: ['**/favicon.svg', '**/sw.ts'],
            maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          },
          devOptions: {
            enabled: false,
            type: 'module',
          },
        }),
      ];
    })(),
  };
});
