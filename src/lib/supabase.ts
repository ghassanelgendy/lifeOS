import { createClient } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import {
  LifeOSAndroidBridge,
  createNativeAuthStorage,
  defaultAuthStorageKey,
  installNativeSignOutSync,
  shouldUseNativeAuthStorage,
} from './androidNativeSession';
import { installIosNativeSessionSync } from './iosNativeSession';
import { installApiLimiter } from './api-limiter';
import { DEMO_ANON_KEY, DEMO_MODE, DEMO_STORAGE_KEY, DEMO_SUPABASE_URL, seedDemoSession } from './demo/demoMode';

// Install egress circuit-breaker BEFORE creating the Supabase client
// so the Supabase SDK's internal fetch calls are also gated.
installApiLimiter();

// Access environment variables securely
// Android debug demo mode (src/lib/demo): fake session + in-memory backend, never the real project.
const supabaseUrl = DEMO_MODE ? DEMO_SUPABASE_URL : import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = DEMO_MODE
  ? DEMO_ANON_KEY
  : import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

if (typeof window !== 'undefined' && supabaseUrl && supabaseAnonKey) {
  try {
    const existing = JSON.parse(window.localStorage.getItem('lifeos_extension_sync') || '{}');
    window.localStorage.setItem(
      'lifeos_extension_sync',
      JSON.stringify({
        ...existing,
        supabaseUrl,
        supabaseAnonKey,
        syncedAt: new Date().toISOString(),
      })
    );
    (window as any).__LIFEOS_CONFIG__ = { supabaseUrl, supabaseAnonKey };
  } catch {}
}

// Initialize Supabase client
// You can pass a generic <Database> type here if you have generated types
const localStore = typeof window !== 'undefined' ? window.localStorage : undefined;
if (DEMO_MODE) seedDemoSession(localStore);

// Android APK: the session lives in the native Keystore-backed store so background workers can
// use and refresh it (see androidNativeSession.ts). Web, iOS, desktop and demo keep localStorage.
const useNativeAuthStorage =
  localStore !== undefined &&
  !!supabaseUrl &&
  shouldUseNativeAuthStorage(import.meta.env.MODE, Capacitor.getPlatform(), DEMO_MODE);
const storage = useNativeAuthStorage ? createNativeAuthStorage(LifeOSAndroidBridge, localStore) : localStore;

// Demo fixtures live in a lazily-loaded chunk, so normal builds never load them.
const demoFetch: typeof fetch = (input, init) =>
  import('./demo/demoBackend').then((m) => m.getDemoBackend().fetch(input, init));

export const supabase = createClient(
  supabaseUrl || 'https://placeholder-lifeos.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
  {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    ...(storage ? { storage } : {}),
    ...(DEMO_MODE ? { storageKey: DEMO_STORAGE_KEY } : {}),
    // Same as the supabase-js default, but pinned: native reads the session under this key.
    ...(useNativeAuthStorage ? { storageKey: defaultAuthStorageKey(supabaseUrl as string) } : {}),
  },
  ...(DEMO_MODE ? { global: { fetch: demoFetch } } : {}),
});

if (useNativeAuthStorage) installNativeSignOutSync(supabase.auth, LifeOSAndroidBridge);
if (!DEMO_MODE && Capacitor.getPlatform() === 'ios' && supabaseUrl && supabaseAnonKey) {
  installIosNativeSessionSync(supabase.auth, supabaseUrl, supabaseAnonKey);
}
