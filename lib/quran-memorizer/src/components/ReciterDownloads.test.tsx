import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReciterDownloads } from './ReciterDownloads';
import {
  getQuranDownloadState,
  resetQuranAudioDownloader,
  surahDownloadKey,
} from '../services/quranAudioDownloader';
import { resetQuranAudioIndex } from '../services/quranAudioIndex';

const ALAFASY = { id: 'alafasy', name: 'مشاري راشد العفاسي', shortName: 'العفاسي', subfolder: 'Alafasy_128kbps' };
const HUSARY = { id: 'husary', name: 'محمود خليل الحصري', shortName: 'الحصري', subfolder: 'Husary_128kbps' };

function createFakeCaches() {
  const store = new Map<string, Response>();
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
  return { cachesApi: { open: vi.fn(async () => cache as Cache) }, store };
}

describe('ReciterDownloads active download visibility and manual protection', () => {
  beforeEach(() => {
    resetQuranAudioDownloader();
    resetQuranAudioIndex();
  });

  afterEach(() => {
    resetQuranAudioDownloader();
    resetQuranAudioIndex();
    vi.unstubAllGlobals();
  });

  it('keeps showing active download (what, progress, stop) after switching reciter/surah and prevents replacing a running manual download', async () => {
    const { cachesApi } = createFakeCaches();
    vi.stubGlobal('caches', cachesApi);

    const pending: Array<{ resolve: () => void }> = [];
    let aborted = false;
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        return new Promise<Response>((resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            aborted = true;
            reject(new DOMException('Aborted', 'AbortError'));
          });
          pending.push({
            resolve: () =>
              resolve(new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } })),
          });
        });
      }),
    );

    const { rerender } = render(<ReciterDownloads reciter={ALAFASY} surahNumber={108} surahName="الكوثر" />);

    // Start manual download for Alafasy Surah 108 (Al-Kawthar, 3 ayahs).
    fireEvent.click(screen.getByRole('button', { name: /تحميل سورة الكوثر/ }));
    await waitFor(() =>
      expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Alafasy_128kbps', 108)),
    );

    // Resolve 1 of 3 ayahs so progress shows 33% (1/3).
    await waitFor(() => expect(pending.length).toBeGreaterThan(0));
    pending.shift()!.resolve();
    await waitFor(() => expect(getQuranDownloadState().saved).toBe(1));

    // Switch to a DIFFERENT reciter and surah (Husary, Surah 112 Al-Ikhlas).
    rerender(<ReciterDownloads reciter={HUSARY} surahNumber={112} surahName="الإخلاص" />);

    // Active download banner MUST still show what is downloading, progress, and stop control.
    const banner = screen.getByTestId('active-quran-download');
    expect(banner.textContent).toContain('سورة الكوثر');
    expect(banner.textContent).toContain('مشاري راشد العفاسي');
    expect(banner.textContent).toContain('33%');

    // Other manual download buttons must be disabled so they cannot silently replace the active manual download.
    const ikhlasBtn = screen.getByRole('button', { name: /تحميل سورة الإخلاص/ }) as HTMLButtonElement;
    expect(ikhlasBtn.disabled).toBe(true);
    fireEvent.click(ikhlasBtn);
    expect(aborted).toBe(false);
    expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Alafasy_128kbps', 108));

    // Clicking the stop control in the active download banner cancels the running download.
    fireEvent.click(screen.getByRole('button', { name: /إيقاف تحميل سورة الكوثر/ }));
    await waitFor(() => expect(getQuranDownloadState().activeKey).toBeNull());
    expect(aborted).toBe(true);
    expect(screen.queryByTestId('active-quran-download')).toBeNull();
  });
});
