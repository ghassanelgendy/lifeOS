import { afterEach, describe, expect, it, vi } from 'vitest';
import { getStatus, installApiLimiter, uninstallApiLimiter } from './api-limiter';

describe('api limiter and static media', () => {
  const original = globalThis.fetch;
  afterEach(() => {
    uninstallApiLimiter();
    globalThis.fetch = original;
  });

  it('does not count exercise photos toward the Supabase budget or rate limit', async () => {
    const network = vi.fn(async () => new Response('ok'));
    globalThis.fetch = network as unknown as typeof fetch;
    installApiLimiter();
    const before = getStatus();
    for (let i = 0; i < 200; i++) {
      await fetch(`https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/x${i}/0.jpg`);
    }
    expect(network).toHaveBeenCalledTimes(200);
    expect(getStatus()).toEqual(before);
  });
});
