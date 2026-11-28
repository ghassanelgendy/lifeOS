import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEMO_STORAGE_KEY, DEMO_USER_ID } from './demoMode';

// Loads the real src/lib/supabase.ts under a given env, so we test the actual wiring.
async function loadClient(env: Record<string, string>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  const { supabase } = await import('../supabase');
  return supabase;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  window.localStorage.removeItem(DEMO_STORAGE_KEY);
});

describe('supabase client wiring', () => {
  it('demo env: serves fixtures and a signed-in session without calling the network', async () => {
    const netFetch = vi.fn(() => Promise.reject(new Error('network used in demo mode')));
    vi.stubGlobal('fetch', netFetch);
    const supabase = await loadClient({ MODE: 'android', VITE_DEMO_MODE: '1', VITE_ANDROID_BUILD_TYPE: 'debug' });

    const { data: sessionData } = await supabase.auth.getSession();
    expect(sessionData.session?.user.id).toBe(DEMO_USER_ID);

    const { data, error } = await supabase.from('habits').select('*').eq('user_id', DEMO_USER_ID);
    expect(error).toBeNull();
    expect(data!.length).toBeGreaterThan(0);

    const { data: userData } = await supabase.auth.getUser();
    expect(userData.user?.id).toBe(DEMO_USER_ID);
    expect(netFetch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('normal android debug env: no demo session is seeded', async () => {
    const supabase = await loadClient({ MODE: 'android', VITE_ANDROID_BUILD_TYPE: 'debug', VITE_DEMO_MODE: '' });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBeNull();
    const { data } = await supabase.auth.getSession();
    expect(data.session).toBeNull();
  });

  it('android release env ignores VITE_DEMO_MODE=1', async () => {
    const supabase = await loadClient({ MODE: 'android', VITE_DEMO_MODE: '1', VITE_ANDROID_BUILD_TYPE: 'release' });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBeNull();
    const { data } = await supabase.auth.getSession();
    expect(data.session).toBeNull();
  });
});
