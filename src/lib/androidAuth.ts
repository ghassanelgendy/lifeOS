import { Capacitor } from '@capacitor/core';

/**
 * Android (Capacitor) auth helpers.
 *
 * Google OAuth on Android: `signInWithOAuth` navigates the WebView to the Supabase authorize URL,
 * which Capacitor hands to the system browser (Google blocks OAuth inside embedded WebViews).
 * Supabase then redirects to `lifeos://auth/callback`, which the intent filter in
 * AndroidManifest.xml delivers back to the app as an `appUrlOpen` event (or as the launch URL if
 * Android killed the activity meanwhile). This module turns that URL into a Supabase session.
 */

export function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export type AuthCallback =
  | { kind: 'code'; code: string }
  | { kind: 'tokens'; accessToken: string; refreshToken: string }
  | { kind: 'error'; message: string };

/** Parse a `lifeos://auth/callback…` URL. Returns null for URLs that are not auth callbacks. */
export function parseAuthCallbackUrl(url: string): AuthCallback | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'lifeos:') return null;

  const isCallback =
    parsed.host === 'auth' ||
    parsed.host === 'login-callback' ||
    parsed.pathname.includes('callback');
  const hash = new URLSearchParams(parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash);
  const query = parsed.searchParams;
  const get = (key: string) => hash.get(key) ?? query.get(key);

  if (!isCallback && !get('access_token') && !get('code')) return null;

  const error = get('error_description') ?? get('error');
  if (error) return { kind: 'error', message: error };

  const accessToken = get('access_token');
  if (accessToken) return { kind: 'tokens', accessToken, refreshToken: get('refresh_token') ?? '' };

  const code = get('code');
  if (code) return { kind: 'code', code };

  return isCallback ? { kind: 'error', message: 'Sign-in callback had no session' } : null;
}

type AuthClient = {
  auth: {
    exchangeCodeForSession(code: string): Promise<{ error: unknown }>;
    setSession(tokens: { access_token: string; refresh_token: string }): Promise<{ error: unknown }>;
  };
};

/** Establish a session from a parsed callback. Resolves to an error message, or null on success. */
export async function completeAuthCallback(client: AuthClient, cb: AuthCallback): Promise<string | null> {
  if (cb.kind === 'error') return cb.message;
  try {
    const { error } =
      cb.kind === 'code'
        ? await client.auth.exchangeCodeForSession(cb.code)
        : await client.auth.setSession({ access_token: cb.accessToken, refresh_token: cb.refreshToken });
    if (error) return error instanceof Error ? error.message : String((error as { message?: string }).message ?? error);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

const handledUrls = new Set<string>();

/**
 * Handle an incoming deep link once (cold-start launch URL and `appUrlOpen` can both report it).
 * Returns null when the URL is not an auth callback or was already handled.
 */
export async function handleAuthDeepLink(
  client: AuthClient,
  url: string,
): Promise<{ ok: true } | { ok: false; message: string } | null> {
  const cb = parseAuthCallbackUrl(url);
  if (!cb || handledUrls.has(url)) return null;
  handledUrls.add(url);
  const message = await completeAuthCallback(client, cb);
  return message ? { ok: false, message } : { ok: true };
}
