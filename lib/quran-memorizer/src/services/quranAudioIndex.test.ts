import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SURAHS } from './quranData';
import { getAyahAudioUrl } from './quranApi';
import {
  formatReciterOptionLabel,
  loadQuranAudioIndex,
  offlineStatusLabel,
  resetQuranAudioIndex,
  verifySurahAudioCache,
} from './quranAudioIndex';
import { QURAN_AUDIO_CACHE, downloadMedia, removeMedia } from '../../../../src/lib/mediaCache';

function createFakeCaches(initialUrls: string[] = []) {
  const store = new Map<string, Response>(initialUrls.map((u) => [u, new Response('audio')]));
  const keys = vi.fn(async () => Array.from(store.keys(), (url) => ({ url } as Request)));
  const cache: Partial<Cache> = {
    keys,
    match: vi.fn(async (req: RequestInfo | URL) => {
      const url = typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
      return store.get(url)?.clone();
    }),
    put: vi.fn(async (req: RequestInfo | URL, res: Response) => {
      const url = typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
      store.set(url, res);
    }),
    delete: vi.fn(async (req: RequestInfo | URL) => {
      const url = typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
      return store.delete(url);
    }),
  };
  const open = vi.fn(async () => cache as Cache);
  return { cachesApi: { open }, keys, store };
}

describe('quranAudioIndex', () => {
  beforeEach(() => {
    resetQuranAudioIndex();
  });

  afterEach(() => {
    resetQuranAudioIndex();
    vi.unstubAllGlobals();
  });

  it('scans Cache API keys only once and answers reciter/surah/mushaf lookups in O(1)', async () => {
    // Surah 108 (Al-Kawthar, 3 ayahs) saved for Alafasy; partial (2/7) of Surah 1 for Husary;
    // full Mushaf (all 114 surahs / 6236 ayahs) saved for Sudais.
    const seeded: string[] = [
      getAyahAudioUrl('Alafasy_128kbps', 108, 1),
      getAyahAudioUrl('Alafasy_128kbps', 108, 2),
      getAyahAudioUrl('Alafasy_128kbps', 108, 3),
      getAyahAudioUrl('Husary_128kbps', 1, 1),
      getAyahAudioUrl('Husary_128kbps', 1, 2),
    ];
    for (const surah of SURAHS) {
      for (let ayah = 1; ayah <= surah.versesCount; ayah++) {
        seeded.push(getAyahAudioUrl('Abdurrahmaan_As-Sudais_192kbps', surah.id, ayah));
      }
    }

    const { cachesApi, keys } = createFakeCaches(seeded);
    vi.stubGlobal('caches', cachesApi);

    const snap1 = await loadQuranAudioIndex();
    // Repeated loads (e.g. reopening the player sheet or switching reciters/surahs) must not re-scan.
    const snap2 = await loadQuranAudioIndex();
    const snap3 = await loadQuranAudioIndex();
    expect(keys).toHaveBeenCalledTimes(1);
    expect(snap1).toBe(snap2);
    expect(snap2).toBe(snap3);

    expect(snap1.getStatus('Alafasy_128kbps', 108)).toBe('surah');
    expect(snap1.getStatus('Alafasy_128kbps', 1)).toBe('none');
    expect(snap1.isMushafSaved('Alafasy_128kbps')).toBe(false);

    // Partial surah is not marked as complete.
    expect(snap1.getSurahSavedCount('Husary_128kbps', 1)).toBe(2);
    expect(snap1.getStatus('Husary_128kbps', 1)).toBe('none');

    // Full mushaf takes precedence over single surah status.
    expect(snap1.isMushafSaved('Abdurrahmaan_As-Sudais_192kbps')).toBe(true);
    expect(snap1.getStatus('Abdurrahmaan_As-Sudais_192kbps', 108)).toBe('mushaf');
    expect(snap1.getStatus('Abdurrahmaan_As-Sudais_192kbps', 2)).toBe('mushaf');

    expect(offlineStatusLabel('mushaf')).toBe('المصحف محفوظ');
    expect(offlineStatusLabel('surah')).toBe('السورة محفوظة');
    expect(offlineStatusLabel('none')).toBeNull();
    expect(formatReciterOptionLabel('مشاري راشد العفاسي', 'surah')).toBe('مشاري راشد العفاسي · السورة محفوظة');
    expect(formatReciterOptionLabel('عبد الرحمن السديس', 'mushaf')).toBe('عبد الرحمن السديس · المصحف محفوظ');
    expect(formatReciterOptionLabel('محمود خليل الحصري', 'none')).toBe('محمود خليل الحصري');
  });

  it('updates incrementally on downloadMedia and removeMedia without re-scanning the index', async () => {
    const { cachesApi, keys } = createFakeCaches([]);
    vi.stubGlobal('caches', cachesApi);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } })),
    );

    const initial = await loadQuranAudioIndex();
    expect(keys).toHaveBeenCalledTimes(1);
    expect(initial.getStatus('Alafasy_128kbps', 108)).toBe('none');

    const kawtharUrls = [1, 2, 3].map((a) => getAyahAudioUrl('Alafasy_128kbps', 108, a));
    await downloadMedia(QURAN_AUDIO_CACHE, kawtharUrls);

    const afterDownload = await loadQuranAudioIndex();
    // downloadMedia itself calls cache.keys() once to skip stored URLs, but the index itself never re-scans.
    expect(keys).toHaveBeenCalledTimes(2);
    expect(afterDownload.getStatus('Alafasy_128kbps', 108)).toBe('surah');
    expect(afterDownload.getSurahSavedCount('Alafasy_128kbps', 108)).toBe(3);

    await removeMedia(QURAN_AUDIO_CACHE, [kawtharUrls[0]]);
    const afterRemove = await loadQuranAudioIndex();
    expect(keys).toHaveBeenCalledTimes(2);
    expect(afterRemove.getStatus('Alafasy_128kbps', 108)).toBe('none');
    expect(afterRemove.getSurahSavedCount('Alafasy_128kbps', 108)).toBe(2);
  });

  it('re-verifies only the current surah via cache.match without rescanning all keys (handles eviction/cross-tab changes)', async () => {
    const kawtharUrls = [1, 2, 3].map((a) => getAyahAudioUrl('Alafasy_128kbps', 108, a));
    const ikhlasUrls = [1, 2, 3, 4].map((a) => getAyahAudioUrl('Alafasy_128kbps', 112, a));
    const { cachesApi, keys, store } = createFakeCaches(kawtharUrls);
    vi.stubGlobal('caches', cachesApi);

    const initial = await loadQuranAudioIndex();
    expect(keys).toHaveBeenCalledTimes(1);
    expect(initial.getStatus('Alafasy_128kbps', 108)).toBe('surah');
    expect(initial.getStatus('Alafasy_128kbps', 112)).toBe('none');

    // Simulate browser eviction or another tab deleting an ayah of Surah 108 and adding Surah 112.
    store.delete(kawtharUrls[0]);
    for (const url of ikhlasUrls) store.set(url, new Response('audio'));

    // Re-verify Surah 108: reconciles eviction without calling cache.keys().
    await verifySurahAudioCache('Alafasy_128kbps', 108);
    expect(keys).toHaveBeenCalledTimes(1);
    expect((await loadQuranAudioIndex()).getStatus('Alafasy_128kbps', 108)).toBe('none');
    expect((await loadQuranAudioIndex()).getSurahSavedCount('Alafasy_128kbps', 108)).toBe(2);

    // Re-verify Surah 112: detects cross-tab download without calling cache.keys().
    await verifySurahAudioCache('Alafasy_128kbps', 112);
    expect(keys).toHaveBeenCalledTimes(1);
    expect((await loadQuranAudioIndex()).getStatus('Alafasy_128kbps', 112)).toBe('surah');
  });

  it('honors a removal that occurs while the initial cache.keys() scan is in flight', async () => {
    const kawtharUrls = [1, 2, 3].map((a) => getAyahAudioUrl('Alafasy_128kbps', 108, a));
    const store = new Map<string, Response>(kawtharUrls.map((u) => [u, new Response('audio')]));

    let resolveKeys!: (reqs: Request[]) => void;
    const staleSnapshot = kawtharUrls.map((url) => ({ url } as Request));
    const cache: Partial<Cache> = {
      keys: vi.fn(
        () =>
          new Promise<Request[]>((resolve) => {
            resolveKeys = resolve;
          }),
      ),
      delete: vi.fn(async (req: RequestInfo | URL) => {
        const url = typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
        return store.delete(url);
      }),
    };
    vi.stubGlobal('caches', { open: vi.fn(async () => cache as Cache) });

    // Start initial scan (holds before cache.keys() resolves).
    const loadPromise = loadQuranAudioIndex();
    await vi.waitFor(() => expect(resolveKeys).toBeTypeOf('function'));

    // While cache.keys() is pending, remove ayah 1 & 2.
    await removeMedia(QURAN_AUDIO_CACHE, [kawtharUrls[0], kawtharUrls[1]]);

    // Now cache.keys() resolves with the stale pre-delete list.
    resolveKeys(staleSnapshot);
    const snap = await loadPromise;

    expect(snap.getStatus('Alafasy_128kbps', 108)).toBe('none');
    expect(snap.getSurahSavedCount('Alafasy_128kbps', 108)).toBe(1);
  });
});
