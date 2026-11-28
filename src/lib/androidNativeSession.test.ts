import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildNativeBridgeConfig,
  createNativeAuthStorage,
  defaultAuthStorageKey,
  installNativeSignOutSync,
  shouldUseNativeAuthStorage,
  type NativeAuthStorageBridge,
} from './androidNativeSession';

function memoryBridge(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  const bridge = {
    store,
    storageGetItem: vi.fn(async ({ key }: { key: string }) => ({ value: store.get(key) ?? null })),
    storageSetItem: vi.fn(async ({ key, value }: { key: string; value: string }) => {
      store.set(key, value);
    }),
    storageRemoveItem: vi.fn(async ({ key }: { key: string }) => {
      store.delete(key);
    }),
  };
  return bridge satisfies NativeAuthStorageBridge & { store: Map<string, string> };
}

afterEach(() => {
  window.localStorage.clear();
});

describe('shouldUseNativeAuthStorage', () => {
  it('only in android mode on an android device outside demo mode', () => {
    expect(shouldUseNativeAuthStorage('android', 'android', false)).toBe(true);
    expect(shouldUseNativeAuthStorage('android', 'android', true)).toBe(false);
    expect(shouldUseNativeAuthStorage('android', 'web', false)).toBe(false);
    expect(shouldUseNativeAuthStorage('production', 'android', false)).toBe(false);
    expect(shouldUseNativeAuthStorage('ios', 'ios', false)).toBe(false);
  });
});

describe('defaultAuthStorageKey', () => {
  it('matches the supabase-js default key', () => {
    expect(defaultAuthStorageKey('https://abcdefgh.supabase.co')).toBe('sb-abcdefgh-auth-token');
  });
});

describe('buildNativeBridgeConfig', () => {
  it('passes URL + anon key + storage key and strips trailing slashes', () => {
    expect(
      buildNativeBridgeConfig({ userId: ' u1 ', supabaseUrl: 'https://proj.supabase.co/', supabaseAnonKey: 'anon' })
    ).toEqual({
      userId: 'u1',
      supabaseUrl: 'https://proj.supabase.co',
      supabaseAnonKey: 'anon',
      storageKey: 'sb-proj-auth-token',
    });
  });

  it('refuses missing or non-https config instead of falling back to a hardcoded project', () => {
    expect(buildNativeBridgeConfig({ userId: 'u1', supabaseUrl: undefined, supabaseAnonKey: 'anon' })).toBeNull();
    expect(buildNativeBridgeConfig({ userId: 'u1', supabaseUrl: 'https://p.supabase.co', supabaseAnonKey: '' })).toBeNull();
    expect(buildNativeBridgeConfig({ userId: '', supabaseUrl: 'https://p.supabase.co', supabaseAnonKey: 'a' })).toBeNull();
    expect(buildNativeBridgeConfig({ userId: 'u1', supabaseUrl: 'http://p.supabase.co', supabaseAnonKey: 'a' })).toBeNull();
  });
});

describe('createNativeAuthStorage', () => {
  it('reads, writes and removes through the native bridge', async () => {
    const bridge = memoryBridge();
    const storage = createNativeAuthStorage(bridge, window.localStorage);
    await storage.setItem('k', '{"refresh_token":"r1"}');
    expect(bridge.store.get('k')).toBe('{"refresh_token":"r1"}');
    expect(window.localStorage.getItem('k')).toBeNull();
    expect(await storage.getItem('k')).toBe('{"refresh_token":"r1"}');

    // A native refresh rotates the token; the WebView sees it on its next read.
    bridge.store.set('k', '{"refresh_token":"r2"}');
    expect(await storage.getItem('k')).toBe('{"refresh_token":"r2"}');

    await storage.removeItem('k');
    expect(bridge.store.has('k')).toBe(false);
    expect(await storage.getItem('k')).toBeNull();
  });

  it('migrates a session that older APKs kept in localStorage', async () => {
    window.localStorage.setItem('k', 'legacy-session');
    const bridge = memoryBridge();
    const storage = createNativeAuthStorage(bridge, window.localStorage);
    expect(await storage.getItem('k')).toBe('legacy-session');
    expect(bridge.store.get('k')).toBe('legacy-session');
    expect(window.localStorage.getItem('k')).toBeNull();
  });

  it('falls back to localStorage when the bridge fails', async () => {
    const broken: NativeAuthStorageBridge = {
      storageGetItem: vi.fn().mockRejectedValue(new Error('no plugin')),
      storageSetItem: vi.fn().mockRejectedValue(new Error('no plugin')),
      storageRemoveItem: vi.fn().mockRejectedValue(new Error('no plugin')),
    };
    const storage = createNativeAuthStorage(broken, window.localStorage);
    await storage.setItem('k', 'v');
    expect(window.localStorage.getItem('k')).toBe('v');
    expect(await storage.getItem('k')).toBe('v');
    await storage.removeItem('k');
    expect(window.localStorage.getItem('k')).toBeNull();
  });
});

describe('installNativeSignOutSync', () => {
  it('clears the native session on SIGNED_OUT only', () => {
    let listener: (event: string, session: unknown) => void = () => undefined;
    const auth = { onAuthStateChange: (cb: typeof listener) => { listener = cb; } };
    const bridge = { clearSession: vi.fn().mockResolvedValue(undefined) };
    installNativeSignOutSync(auth, bridge);
    listener('TOKEN_REFRESHED', {});
    listener('SIGNED_IN', {});
    expect(bridge.clearSession).not.toHaveBeenCalled();
    listener('SIGNED_OUT', null);
    expect(bridge.clearSession).toHaveBeenCalledTimes(1);
  });
});

describe('supabase client on an Android device', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock('@capacitor/core');
    vi.resetModules();
  });

  it('keeps the auth session in the native store under the pinned key', async () => {
    vi.resetModules();
    vi.stubEnv('MODE', 'android');
    vi.stubEnv('VITE_SUPABASE_URL', 'https://testproj.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    vi.stubEnv('VITE_DEMO_MODE', '');
    const bridge = { ...memoryBridge(), clearSession: vi.fn().mockResolvedValue(undefined) };
    vi.doMock('@capacitor/core', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@capacitor/core')>();
      return {
        ...actual,
        Capacitor: { ...actual.Capacitor, getPlatform: () => 'android', isNativePlatform: () => true },
        registerPlugin: () => bridge,
      };
    });
    const { supabase } = await import('./supabase');
    const { data } = await supabase.auth.getSession();
    expect(data.session).toBeNull();
    expect(bridge.storageGetItem).toHaveBeenCalledWith({ key: 'sb-testproj-auth-token' });
  });
});
