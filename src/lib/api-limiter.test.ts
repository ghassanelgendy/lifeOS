import { afterEach, describe, expect, it, vi } from 'vitest';
import { getStatus, installApiLimiter, resetEgressCounter, setBudgetMB, uninstallApiLimiter } from './api-limiter';
import { RECITER_THUMBNAIL_BASE_URL } from './quranArtwork';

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

  it('does not count Quran audio downloads toward the Supabase budget or trigger emergency mode', async () => {
    const network = vi.fn(async () => new Response('mp3'));
    globalThis.fetch = network as unknown as typeof fetch;
    installApiLimiter();
    const before = getStatus();
    for (let ayah = 1; ayah <= 286; ayah++) {
      const n = String(ayah).padStart(3, '0');
      await fetch(`https://everyayah.com/data/Alafasy_128kbps/002${n}.mp3`);
    }
    expect(network).toHaveBeenCalledTimes(286);
    expect(getStatus()).toEqual(before);
    expect(getStatus().emergency).toBe(false);
  });

  it('does not count or block Cloudflare R2 reciter thumbnails even in emergency mode', async () => {
    const network = vi.fn(async () => new Response('png', { headers: { 'Content-Type': 'image/png' } }));
    globalThis.fetch = network as unknown as typeof fetch;
    installApiLimiter();
    setBudgetMB(0); // force emergency mode
    expect(getStatus().emergency).toBe(true);
    const before = getStatus();

    const res = await fetch(`${RECITER_THUMBNAIL_BASE_URL}alafasy.png`, { mode: 'cors' });
    expect(res.ok).toBe(true);
    expect(network).toHaveBeenCalledTimes(1);
    expect(getStatus()).toEqual(before);

    setBudgetMB(200);
    resetEgressCounter();
  });
});
