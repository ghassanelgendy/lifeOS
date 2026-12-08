import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAyahAudioUrl } from './quranApi';
import { loadQuranAudioIndex, resetQuranAudioIndex } from './quranAudioIndex';
import {
  AUTO_QUOTA_ERROR_MESSAGE,
  canAutoDownloadAudio,
  cancelDownload,
  checkCanAutoDownloadAudio,
  getQuranDownloadState,
  isIosWebAutoDownloadUnavailable,
  mushafDownloadKey,
  removeDownloadedAudio,
  resetQuranAudioDownloader,
  startAutoDownloadSurah,
  startManualDownload,
  surahDownloadKey,
} from './quranAudioDownloader';
import { getPersistedUiSlice, useUIStore } from '../../../../src/stores/useUIStore';
import { useToastStore } from '../../../../src/components/ui/Toast';

const nativeMocks = vi.hoisted(() => {
  const listeners = new Set<(status: { connected: boolean; connectionType: string }) => void>();
  return {
    isNative: false,
    status: { connected: true, connectionType: 'wifi' as string },
    listeners,
    getStatus: vi.fn(async () => nativeMocks.status),
    addListener: vi.fn(
      async (
        _event: string,
        cb: (status: { connected: boolean; connectionType: string }) => void,
      ) => {
        listeners.add(cb);
        return {
          remove: vi.fn(async () => {
            listeners.delete(cb);
          }),
        };
      },
    ),
  };
});

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => nativeMocks.isNative,
    getPlatform: () => (nativeMocks.isNative ? 'ios' : 'web'),
  },
}));

vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: nativeMocks.getStatus,
    addListener: nativeMocks.addListener,
  },
}));

function createFakeCaches(initialUrls: string[] = []) {
  const store = new Map<string, Response>(initialUrls.map((u) => [u, new Response('audio')]));
  const cache: Partial<Cache> = {
    keys: vi.fn(async () => Array.from(store.keys(), (url) => ({ url } as Request))),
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
  return { cachesApi: { open: vi.fn(async () => cache as Cache) }, store, cache };
}

describe('canAutoDownloadAudio & platform/network guards', () => {
  beforeEach(() => {
    nativeMocks.isNative = false;
    nativeMocks.status = { connected: true, connectionType: 'wifi' };
    nativeMocks.listeners.clear();
    nativeMocks.getStatus.mockClear();
    nativeMocks.addListener.mockClear();
    resetQuranAudioDownloader();
    resetQuranAudioIndex();
    vi.stubGlobal('caches', createFakeCaches().cachesApi);
  });

  afterEach(() => {
    nativeMocks.isNative = false;
    nativeMocks.listeners.clear();
    delete (window as unknown as { __TAURI__?: unknown }).__TAURI__;
    resetQuranAudioDownloader();
    resetQuranAudioIndex();
    vi.unstubAllGlobals();
  });

  it('defaults the setting to OFF in useUIStore and keeps it per-device (excluded from synced slice)', () => {
    expect(useUIStore.getState().quranAutoDownloadAudio).toBe(false);
    useUIStore.setState({ quranAutoDownloadAudio: true });
    const syncedSlice = getPersistedUiSlice(useUIStore.getState()) as Record<string, unknown>;
    expect('quranAutoDownloadAudio' in syncedSlice).toBe(false);
    useUIStore.setState({ quranAutoDownloadAudio: false });
  });

  it('skips when offline, saveData, or cellular, and allows on Wi-Fi or desktop browser/app', () => {
    expect(canAutoDownloadAudio({ onLine: false })).toBe(false);
    expect(canAutoDownloadAudio({ onLine: true, connection: { saveData: true, type: 'wifi' } })).toBe(false);
    expect(canAutoDownloadAudio({ onLine: true, connection: { saveData: false, type: 'cellular' } })).toBe(false);
    expect(canAutoDownloadAudio({ onLine: true, connection: { type: 'none' } })).toBe(false);
    expect(canAutoDownloadAudio({ onLine: true, connection: { saveData: false, type: 'wifi' } })).toBe(true);
    // Desktop Chrome often leaves `type` undefined and sets `effectiveType: '4g'`.
    expect(canAutoDownloadAudio({ onLine: true, connection: { saveData: false, effectiveType: '4g' } })).toBe(true);
    expect(
      canAutoDownloadAudio({
        onLine: true,
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
        platform: 'MacIntel',
        maxTouchPoints: 0,
      }),
    ).toBe(true);

    // Desktop app (Tauri) may download even without navigator.connection.
    (window as unknown as { __TAURI__?: unknown }).__TAURI__ = {};
    expect(isIosWebAutoDownloadUnavailable({ onLine: true })).toBe(false);
    expect(canAutoDownloadAudio({ onLine: true })).toBe(true);
  });

  it('never auto-downloads on iOS web/PWA (iPhone, iPad, or iPadOS desktop-mode Safari)', async () => {
    const iphoneNav = {
      onLine: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
    };
    const ipadDesktopModeNav = {
      onLine: true,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    };

    expect(isIosWebAutoDownloadUnavailable(iphoneNav)).toBe(true);
    expect(isIosWebAutoDownloadUnavailable(ipadDesktopModeNav)).toBe(true);
    expect(canAutoDownloadAudio(iphoneNav)).toBe(false);
    expect(canAutoDownloadAudio(ipadDesktopModeNav)).toBe(false);
    expect(await checkCanAutoDownloadAudio(iphoneNav)).toBe(false);

    const origNav = globalThis.navigator;
    vi.stubGlobal('navigator', { ...iphoneNav, storage: origNav.storage });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await startAutoDownloadSurah('Alafasy_128kbps', 108);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('on native Capacitor, allows auto-download only when @capacitor/network reports wifi and aborts on change', async () => {
    nativeMocks.isNative = true;

    // Cellular -> disallowed
    nativeMocks.status = { connected: true, connectionType: 'cellular' };
    expect(await checkCanAutoDownloadAudio()).toBe(false);

    // Unknown -> disallowed
    nativeMocks.status = { connected: true, connectionType: 'unknown' };
    expect(await checkCanAutoDownloadAudio()).toBe(false);

    // Disconnected -> disallowed
    nativeMocks.status = { connected: false, connectionType: 'wifi' };
    expect(await checkCanAutoDownloadAudio()).toBe(false);

    // Wi-Fi -> allowed
    nativeMocks.status = { connected: true, connectionType: 'wifi' };
    expect(await checkCanAutoDownloadAudio()).toBe(true);
    // Native iOS app is NOT flagged as iOS web unavailable.
    expect(
      isIosWebAutoDownloadUnavailable({
        onLine: true,
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)',
      }),
    ).toBe(false);

    // Start auto-download on Wi-Fi, then switch to cellular via @capacitor/network change event -> aborts.
    let aborted = false;
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            aborted = true;
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }),
    );

    const promise = startAutoDownloadSurah('Alafasy_128kbps', 108);
    await vi.waitFor(() => expect(nativeMocks.listeners.size).toBe(1));
    await vi.waitFor(() => expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Alafasy_128kbps', 108)));

    nativeMocks.status = { connected: true, connectionType: 'cellular' };
    for (const cb of nativeMocks.listeners) cb(nativeMocks.status);
    await promise;

    expect(aborted).toBe(true);
    expect(getQuranDownloadState().activeKey).toBeNull();
    expect(nativeMocks.listeners.size).toBe(0);
  });
});

describe('quranAudioDownloader coordination', () => {
  beforeEach(() => {
    nativeMocks.isNative = false;
    useToastStore.setState({ toasts: [] });
    resetQuranAudioDownloader();
    resetQuranAudioIndex();
  });

  afterEach(() => {
    resetQuranAudioDownloader();
    resetQuranAudioIndex();
    vi.unstubAllGlobals();
  });

  it('auto-downloads only the current surah and never the whole mushaf', async () => {
    const { cachesApi, store } = createFakeCaches();
    vi.stubGlobal('caches', cachesApi);
    const fetched: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        fetched.push(String(input));
        return new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } });
      }),
    );

    // Surah 108 (Al-Kawthar) has 3 ayahs.
    await startAutoDownloadSurah('Alafasy_128kbps', 108);

    expect(fetched).toEqual([
      getAyahAudioUrl('Alafasy_128kbps', 108, 1),
      getAyahAudioUrl('Alafasy_128kbps', 108, 2),
      getAyahAudioUrl('Alafasy_128kbps', 108, 3),
    ]);
    expect(store.size).toBe(3);

    // Calling again when already cached makes 0 additional fetches.
    await startAutoDownloadSurah('Alafasy_128kbps', 108);
    expect(fetched).toHaveLength(3);
  });

  it('does not duplicate downloads when the manual button is pressed for a surah already auto-downloading', async () => {
    const { cachesApi } = createFakeCaches();
    vi.stubGlobal('caches', cachesApi);

    const resolvers: Array<() => void> = [];
    const fetchedUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        fetchedUrls.push(String(input));
        return new Promise<Response>((resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
          resolvers.push(() =>
            resolve(new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } })),
          );
        });
      }),
    );

    const autoPromise = startAutoDownloadSurah('Alafasy_128kbps', 108);
    await vi.waitFor(() => expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Alafasy_128kbps', 108)));
    expect(getQuranDownloadState().mode).toBe('auto');

    // User presses the manual button for the exact same surah: adopts the running download.
    const manualPromise = startManualDownload({ kind: 'surah', subfolder: 'Alafasy_128kbps', surahNumber: 108 });
    expect(getQuranDownloadState().mode).toBe('manual');

    while (resolvers.length > 0 || getQuranDownloadState().activeKey !== null) {
      const next = resolvers.shift();
      if (next) next();
      else await new Promise((r) => setTimeout(r, 0));
    }
    await Promise.all([autoPromise, manualPromise]);

    // Exactly 3 fetches total (one per ayah in Surah 108), zero duplicates.
    expect(fetchedUrls).toHaveLength(3);
    expect(new Set(fetchedUrls).size).toBe(3);
    expect((await loadQuranAudioIndex()).isSurahSaved('Alafasy_128kbps', 108)).toBe(true);
  });

  it('does not silently replace a running manual download when a second manual download is requested', async () => {
    const { cachesApi } = createFakeCaches();
    vi.stubGlobal('caches', cachesApi);

    const fetchedUrls: string[] = [];
    const resolvers: Array<() => void> = [];
    let firstAborted = false;
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        fetchedUrls.push(url);
        return new Promise<Response>((resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            if (url.includes('Husary_128kbps')) firstAborted = true;
            reject(new DOMException('Aborted', 'AbortError'));
          });
          resolvers.push(() =>
            resolve(new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } })),
          );
        });
      }),
    );

    const first = startManualDownload({ kind: 'surah', subfolder: 'Husary_128kbps', surahNumber: 108 });
    await vi.waitFor(() => expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Husary_128kbps', 108)));

    // Starting a second manual download must NOT abort or replace the running one.
    await startManualDownload({ kind: 'surah', subfolder: 'Alafasy_128kbps', surahNumber: 112 });
    expect(firstAborted).toBe(false);
    expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Husary_128kbps', 108));
    expect(getQuranDownloadState().activeTarget).toEqual({
      kind: 'surah',
      subfolder: 'Husary_128kbps',
      surahNumber: 108,
    });
    expect(fetchedUrls.every((u) => u.includes('Husary_128kbps'))).toBe(true);

    while (resolvers.length > 0 || getQuranDownloadState().activeKey !== null) {
      const next = resolvers.shift();
      if (next) next();
      else await new Promise((r) => setTimeout(r, 0));
    }
    await first;
    expect(fetchedUrls).toHaveLength(3);
  });

  it('does not interrupt or overlap a running manual download when auto-download triggers', async () => {
    const { cachesApi } = createFakeCaches();
    vi.stubGlobal('caches', cachesApi);

    const fetchedUrls: string[] = [];
    const resolvers: Array<() => void> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        fetchedUrls.push(String(input));
        return new Promise<Response>((resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
          resolvers.push(() =>
            resolve(new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } })),
          );
        });
      }),
    );

    const manualPromise = startManualDownload({ kind: 'surah', subfolder: 'Husary_128kbps', surahNumber: 108 });
    await vi.waitFor(() => expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Husary_128kbps', 108)));

    // Auto-download for a different surah must skip while manual download is active.
    await startAutoDownloadSurah('Alafasy_128kbps', 112);
    expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Husary_128kbps', 108));
    expect(fetchedUrls.every((u) => u.includes('Husary_128kbps'))).toBe(true);

    while (resolvers.length > 0 || getQuranDownloadState().activeKey !== null) {
      const next = resolvers.shift();
      if (next) next();
      else await new Promise((r) => setTimeout(r, 0));
    }
    await manualPromise;
    expect(fetchedUrls).toHaveLength(3);
  });

  it('runs only one auto-download at a time and aborts the previous surah when switching', async () => {
    const { cachesApi } = createFakeCaches();
    vi.stubGlobal('caches', cachesApi);

    const activeSurahs = new Set<string>();
    let sawOverlap = false;
    const pending: Array<{ url: string; resolve: () => void }> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const surah = url.slice(-10, -7);
        activeSurahs.add(surah);
        if (activeSurahs.size > 1) sawOverlap = true;
        return new Promise<Response>((resolve, reject) => {
          const done = () => activeSurahs.delete(surah);
          init?.signal?.addEventListener('abort', () => {
            done();
            reject(new DOMException('Aborted', 'AbortError'));
          });
          pending.push({
            url,
            resolve: () => {
              done();
              resolve(new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } }));
            },
          });
        });
      }),
    );

    const first = startAutoDownloadSurah('Alafasy_128kbps', 1);
    await vi.waitFor(() => expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Alafasy_128kbps', 1)));

    const second = startAutoDownloadSurah('Alafasy_128kbps', 108);
    await vi.waitFor(() => expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Alafasy_128kbps', 108)));

    while (pending.length > 0 || getQuranDownloadState().activeKey !== null) {
      const item = pending.shift();
      if (item) item.resolve();
      else await new Promise((r) => setTimeout(r, 0));
    }
    await Promise.all([first, second]);

    expect(sawOverlap).toBe(false);
    expect((await loadQuranAudioIndex()).isSurahSaved('Alafasy_128kbps', 108)).toBe(true);
  });

  it('treats an already-aborted job as non-live: cancel then tap again restarts cleanly', async () => {
    const { cachesApi } = createFakeCaches();
    vi.stubGlobal('caches', cachesApi);

    let releaseDrainingFirst!: () => void;
    let firstFetchAttempt = true;
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        if (firstFetchAttempt) {
          firstFetchAttempt = false;
          // Simulate a slow-draining aborted fetch (does not reject synchronously on abort).
          return new Promise<Response>((_resolve, reject) => {
            releaseDrainingFirst = () => reject(new DOMException('Aborted', 'AbortError'));
            init?.signal?.addEventListener('abort', () => {
              // Intentionally wait for explicit releaseDrainingFirst so the job stays draining.
            });
          });
        }
        return Promise.resolve(new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } }));
      }),
    );

    const key = surahDownloadKey('Alafasy_128kbps', 108);
    const first = startManualDownload({ kind: 'surah', subfolder: 'Alafasy_128kbps', surahNumber: 108 });
    await vi.waitFor(() => expect(releaseDrainingFirst).toBeTypeOf('function'));
    expect(getQuranDownloadState().activeKey).toBe(key);

    // User cancels -> activeKey immediately clears, even while the first fetch is still draining.
    cancelDownload(key);
    expect(getQuranDownloadState().activeKey).toBeNull();

    // User immediately taps download again BEFORE the first job finishes draining!
    const restart = startManualDownload({ kind: 'surah', subfolder: 'Alafasy_128kbps', surahNumber: 108 });

    // Now the draining first fetch settles; the restarted job MUST launch and finish saving Surah 108.
    releaseDrainingFirst();
    await Promise.all([first, restart]);

    expect((await loadQuranAudioIndex()).isSurahSaved('Alafasy_128kbps', 108)).toBe(true);
  });

  it('A -> B -> A while A is aborting does not end up downloading B', async () => {
    const { cachesApi } = createFakeCaches();
    vi.stubGlobal('caches', cachesApi);

    let releaseDrainingA!: () => void;
    let firstA = true;
    const fetchedUrls: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        fetchedUrls.push(url);
        if (firstA && url.includes('/108001.mp3')) {
          firstA = false;
          // Hold A's first fetch open until explicitly released so A stays in draining state after abort.
          return new Promise<Response>((_resolve, reject) => {
            releaseDrainingA = () => reject(new DOMException('Aborted', 'AbortError'));
          });
        }
        return Promise.resolve(new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } }));
      }),
    );

    // Start auto-download for A (Surah 108).
    const jobA1 = startAutoDownloadSurah('Alafasy_128kbps', 108);
    await vi.waitFor(() => expect(releaseDrainingA).toBeTypeOf('function'));
    expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Alafasy_128kbps', 108));

    // Switch to B (Surah 112): aborts A and waits for A's draining promise.
    const jobB = startAutoDownloadSurah('Alafasy_128kbps', 112);
    await vi.waitFor(() => expect(getQuranDownloadState().activeKey).toBeNull());

    // Immediately switch back to A (Surah 108) while A is still draining!
    const jobA2 = startAutoDownloadSurah('Alafasy_128kbps', 108);

    // Release A's draining fetch.
    releaseDrainingA();
    await Promise.all([jobA1, jobB, jobA2]);

    // B (Surah 112) must NEVER have been fetched; A (Surah 108) must be saved.
    expect(fetchedUrls.some((u) => u.includes('/112'))).toBe(false);
    expect((await loadQuranAudioIndex()).isSurahSaved('Alafasy_128kbps', 108)).toBe(true);
    expect((await loadQuranAudioIndex()).isSurahSaved('Alafasy_128kbps', 112)).toBe(false);
  });

  it('never lets pendingManual stick true when invalidated while waiting for an auto-download to abort', async () => {
    const { cachesApi } = createFakeCaches();
    vi.stubGlobal('caches', cachesApi);

    let releaseDrainingAuto!: () => void;
    let autoFetchPending = true;
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL) => {
        if (autoFetchPending) {
          autoFetchPending = false;
          return new Promise<Response>((_resolve, reject) => {
            releaseDrainingAuto = () => reject(new DOMException('Aborted', 'AbortError'));
          });
        }
        return Promise.resolve(new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } }));
      }),
    );

    // 1. Start auto-download for Surah 108 (drains slowly).
    const autoJob = startAutoDownloadSurah('Alafasy_128kbps', 108);
    await vi.waitFor(() => expect(releaseDrainingAuto).toBeTypeOf('function'));
    expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Alafasy_128kbps', 108));

    // 2. Start manual download for Surah 112 -> enters pendingManual while awaiting autoJob abort.
    const manualJob = startManualDownload({ kind: 'surah', subfolder: 'Alafasy_128kbps', surahNumber: 112 });
    await vi.waitFor(() => expect(getQuranDownloadState().activeKey).toBeNull());

    // 3. Invalidate requestSeq while manualJob is still pending (e.g. user cancels Surah 112).
    cancelDownload(surahDownloadKey('Alafasy_128kbps', 112));

    // 4. Release the draining auto fetch; manualJob exits without launching.
    releaseDrainingAuto();
    await Promise.all([autoJob, manualJob]);

    // 5. pendingManual MUST NOT be stuck true: subsequent auto-download for Surah 113 MUST run and succeed!
    await startAutoDownloadSurah('Alafasy_128kbps', 113);
    expect((await loadQuranAudioIndex()).isSurahSaved('Alafasy_128kbps', 113)).toBe(true);
  });

  it('suppresses automatic re-download in the same session after stopping or deleting a surah', async () => {
    const { cachesApi, store } = createFakeCaches();
    vi.stubGlobal('caches', cachesApi);

    const fetched: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        fetched.push(url);
        if (url.includes('/108')) {
          return new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
          });
        }
        return Promise.resolve(new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } }));
      }),
    );

    // 1. Stop a running auto-download for Surah 108 -> next auto play must NOT re-download it.
    const p1 = startAutoDownloadSurah('Alafasy_128kbps', 108);
    await vi.waitFor(() => expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Alafasy_128kbps', 108)));
    cancelDownload(surahDownloadKey('Alafasy_128kbps', 108));
    await p1;

    const countAfterCancel = fetched.length;
    await startAutoDownloadSurah('Alafasy_128kbps', 108);
    expect(fetched.length).toBe(countAfterCancel);

    // 2. Download Surah 112 (4 ayahs), then delete it -> next auto play must NOT re-download it.
    await startAutoDownloadSurah('Alafasy_128kbps', 112);
    expect(store.size).toBe(4);
    await removeDownloadedAudio({ kind: 'surah', subfolder: 'Alafasy_128kbps', surahNumber: 112 });
    expect(store.size).toBe(0);

    const countAfterDelete = fetched.length;
    await startAutoDownloadSurah('Alafasy_128kbps', 112);
    expect(fetched.length).toBe(countAfterDelete);
    expect(store.size).toBe(0);
  });

  it('stops a reciter mushaf download when deleting one of its surahs so it does not silently re-fetch it', async () => {
    // Pre-seed Surah 108 (Al-Kawthar, 3 ayahs) as already saved.
    const seeded = [1, 2, 3].map((a) => getAyahAudioUrl('Alafasy_128kbps', 108, a));
    const { cachesApi, store } = createFakeCaches(seeded);
    vi.stubGlobal('caches', cachesApi);

    const pendingFetches: Array<{ url: string; resolve: () => void }> = [];
    const fetchedUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        fetchedUrls.push(url);
        return new Promise<Response>((resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
          pendingFetches.push({
            url,
            resolve: () =>
              resolve(new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } })),
          });
        });
      }),
    );

    // Start whole-mushaf manual download for Alafasy.
    const mushafPromise = startManualDownload({ kind: 'mushaf', subfolder: 'Alafasy_128kbps' });
    await vi.waitFor(() => expect(getQuranDownloadState().activeKey).toBe(mushafDownloadKey('Alafasy_128kbps')));

    // Delete Surah 108 while the mushaf job is running: must stop the mushaf job and delete Surah 108.
    await removeDownloadedAudio({ kind: 'surah', subfolder: 'Alafasy_128kbps', surahNumber: 108 });
    await mushafPromise;

    expect(getQuranDownloadState().activeKey).toBeNull();
    expect(seeded.every((u) => !store.has(u))).toBe(true);
    expect(fetchedUrls.some((u) => u.includes('/108'))).toBe(false);
  });

  it('stops auto-downloading for the session on QuotaExceededError and notifies the user once', async () => {
    const { cachesApi, cache } = createFakeCaches();
    cache.put = vi.fn(async () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    vi.stubGlobal('caches', cachesApi);
    const fetchMock = vi.fn(
      async () => new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await startAutoDownloadSurah('Alafasy_128kbps', 108);

    expect(getQuranDownloadState().autoQuotaExceeded).toBe(true);
    expect(useToastStore.getState().toasts).toHaveLength(1);
    expect(useToastStore.getState().toasts[0].message).toBe(AUTO_QUOTA_ERROR_MESSAGE);
    expect(useToastStore.getState().toasts[0].tone).toBe('error');

    // Subsequent auto-download attempts in the same session do nothing and do not re-toast.
    const callsAfterQuota = fetchMock.mock.calls.length;
    await startAutoDownloadSurah('Alafasy_128kbps', 112);
    expect(fetchMock.mock.calls.length).toBe(callsAfterQuota);
    expect(useToastStore.getState().toasts).toHaveLength(1);
  });

  it('aborts an active auto-download immediately when the connection changes to cellular', async () => {
    const { cachesApi } = createFakeCaches();
    vi.stubGlobal('caches', cachesApi);

    let connType = 'wifi';
    const changeListeners = new Set<() => void>();
    const connection = {
      get type() {
        return connType;
      },
      saveData: false,
      addEventListener: (_e: string, cb: () => void) => changeListeners.add(cb),
      removeEventListener: (_e: string, cb: () => void) => changeListeners.delete(cb),
    };
    const origNav = globalThis.navigator;
    vi.stubGlobal('navigator', { onLine: true, connection, storage: origNav.storage });

    let aborted = false;
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            aborted = true;
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }),
    );

    const promise = startAutoDownloadSurah('Alafasy_128kbps', 108);
    await vi.waitFor(() => expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Alafasy_128kbps', 108)));

    connType = 'cellular';
    for (const cb of changeListeners) cb();
    await promise;

    expect(aborted).toBe(true);
    expect(getQuranDownloadState().activeKey).toBeNull();
    expect(changeListeners.size).toBe(0);
  });
});
