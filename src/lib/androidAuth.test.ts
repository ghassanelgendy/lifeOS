import { describe, expect, it, vi } from 'vitest';
import { completeAuthCallback, handleAuthDeepLink, parseAuthCallbackUrl } from './androidAuth';

function makeClient(error: unknown = null) {
  return {
    auth: {
      exchangeCodeForSession: vi.fn().mockResolvedValue({ error }),
      setSession: vi.fn().mockResolvedValue({ error }),
    },
  };
}

describe('parseAuthCallbackUrl', () => {
  it('reads implicit-flow tokens from the hash', () => {
    expect(parseAuthCallbackUrl('lifeos://auth/callback#access_token=a&refresh_token=r&type=bearer')).toEqual({
      kind: 'tokens',
      accessToken: 'a',
      refreshToken: 'r',
    });
  });

  it('reads a PKCE code from the query', () => {
    expect(parseAuthCallbackUrl('lifeos://auth/callback?code=abc')).toEqual({ kind: 'code', code: 'abc' });
  });

  it('reports provider errors', () => {
    expect(
      parseAuthCallbackUrl('lifeos://auth/callback?error=access_denied&error_description=User%20cancelled'),
    ).toEqual({ kind: 'error', message: 'User cancelled' });
  });

  it('treats an empty callback as an error', () => {
    expect(parseAuthCallbackUrl('lifeos://auth/callback')).toEqual({
      kind: 'error',
      message: 'Sign-in callback had no session',
    });
  });

  it('ignores non-auth deep links and other schemes', () => {
    expect(parseAuthCallbackUrl('lifeos://tasks?quick=add')).toBeNull();
    expect(parseAuthCallbackUrl('https://example.com/auth/callback#access_token=a')).toBeNull();
    expect(parseAuthCallbackUrl('not a url')).toBeNull();
  });
});

describe('completeAuthCallback', () => {
  it('exchanges a code', async () => {
    const client = makeClient();
    await expect(completeAuthCallback(client, { kind: 'code', code: 'c' })).resolves.toBeNull();
    expect(client.auth.exchangeCodeForSession).toHaveBeenCalledWith('c');
  });

  it('sets a session from tokens', async () => {
    const client = makeClient();
    await completeAuthCallback(client, { kind: 'tokens', accessToken: 'a', refreshToken: 'r' });
    expect(client.auth.setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'r' });
  });

  it('returns the supabase error message', async () => {
    const client = makeClient({ message: 'bad code' });
    await expect(completeAuthCallback(client, { kind: 'code', code: 'c' })).resolves.toBe('bad code');
  });
});

describe('handleAuthDeepLink', () => {
  it('handles each URL only once', async () => {
    const client = makeClient();
    const url = 'lifeos://auth/callback?code=once';
    await expect(handleAuthDeepLink(client, url)).resolves.toEqual({ ok: true });
    await expect(handleAuthDeepLink(client, url)).resolves.toBeNull();
    expect(client.auth.exchangeCodeForSession).toHaveBeenCalledTimes(1);
  });

  it('skips non-auth links', async () => {
    const client = makeClient();
    await expect(handleAuthDeepLink(client, 'lifeos://dashboard')).resolves.toBeNull();
  });
});
