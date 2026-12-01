/**
 * Android debug "demo mode": boots with a fake signed-in session and in-memory fixture data so
 * signed-in screens can be screenshotted on real devices without touching production.
 *
 * Honoured only when ALL of these hold (see `isDemoModeEnabled`):
 *   - Vite mode is `android`
 *   - `VITE_DEMO_MODE=1`
 *   - `VITE_ANDROID_BUILD_TYPE=debug` (set by scripts/android/build-apk.sh; release builds refuse DEMO=1)
 * Web, iOS, desktop and normal Android builds never enter it.
 */
import type { Session, User } from '@supabase/supabase-js';

export interface DemoEnv {
  MODE?: string;
  VITE_DEMO_MODE?: string;
  VITE_ANDROID_BUILD_TYPE?: string;
}

export function isDemoModeEnabled(env: DemoEnv): boolean {
  return env.MODE === 'android' && env.VITE_DEMO_MODE === '1' && env.VITE_ANDROID_BUILD_TYPE === 'debug';
}

export const DEMO_MODE: boolean = isDemoModeEnabled({
  MODE: import.meta.env.MODE,
  VITE_DEMO_MODE: import.meta.env.VITE_DEMO_MODE,
  VITE_ANDROID_BUILD_TYPE: import.meta.env.VITE_ANDROID_BUILD_TYPE,
});

/** Non-routable host (RFC 6761 `.invalid`): anything that escapes the fake fetch fails fast. */
export const DEMO_SUPABASE_URL = 'https://demo.lifeos.invalid';
export const DEMO_ANON_KEY = 'demo-anon-key';
export const DEMO_STORAGE_KEY = 'sb-demo-auth-token';
export const DEMO_USER_ID = 'de300000-0000-4000-8000-000000000001';
export const DEMO_EMAIL = 'demo@lifeos.invalid';

const TEN_YEARS_S = 315_360_000;

function base64Url(value: string): string {
  const b64 =
    typeof btoa === 'function' ? btoa(value) : Buffer.from(value, 'utf8').toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function createDemoUser(nowMs = Date.now()): User {
  const iso = new Date(nowMs).toISOString();
  return {
    id: DEMO_USER_ID,
    email: DEMO_EMAIL,
    aud: 'authenticated',
    role: 'authenticated',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: { name: 'Demo User', full_name: 'Demo User' },
    identities: [],
    created_at: iso,
    updated_at: iso,
  };
}

/** Session with an unsigned JWT (auth-js decodes, never verifies, tokens client-side). */
export function createDemoSession(nowMs = Date.now()): Session {
  const nowS = Math.floor(nowMs / 1000);
  const exp = nowS + TEN_YEARS_S;
  const payload = {
    sub: DEMO_USER_ID,
    email: DEMO_EMAIL,
    role: 'authenticated',
    aud: 'authenticated',
    aal: 'aal1',
    amr: [{ method: 'password', timestamp: nowS }],
    session_id: 'de300000-0000-4000-8000-0000000000aa',
    iat: nowS,
    exp,
  };
  const jwt = `${base64Url(JSON.stringify({ alg: 'none', typ: 'JWT' }))}.${base64Url(JSON.stringify(payload))}.demo`;
  return {
    access_token: jwt,
    refresh_token: 'demo-refresh-token',
    expires_in: TEN_YEARS_S,
    expires_at: exp,
    token_type: 'bearer',
    user: createDemoUser(nowMs),
  };
}

/** Writes the fake session where auth-js (and AuthContext's sync bootstrap) look for it. */
export function seedDemoSession(storage: Pick<Storage, 'setItem'> | undefined, nowMs = Date.now()): void {
  if (!storage) return;
  try {
    storage.setItem(DEMO_STORAGE_KEY, JSON.stringify(createDemoSession(nowMs)));
  } catch {
    /* storage full / unavailable: demo boots signed-out */
  }
}
