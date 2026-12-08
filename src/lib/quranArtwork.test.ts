import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RECITERS } from '../../lib/quran-memorizer/src/services/quranData';
import { QURAN_RECITER_IMAGE_CACHE } from './mediaCache';
import {
  clearQuranArtworkCache,
  getReciterThumbnailUrl,
  LIFEOS_ARTWORK_LOGO_URL,
  RECITER_THUMBNAIL_BASE_URL,
  RECITER_THUMBNAIL_KEYS,
  renderQuranArtworkDataUrl,
  resolveReciterThumbnailKey,
} from './quranArtwork';

interface ImageBehavior {
  reciterMode: 'load' | 'error' | 'hang';
  logoMode?: 'load' | 'error';
}

function mockCanvasAndBrowser(
  behavior: ImageBehavior = { reciterMode: 'error', logoMode: 'error' },
  options: { taintFirstCanvas?: boolean } = {},
) {
  const ctx = {
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn(() => ({ width: 40 })),
    drawImage: vi.fn(),
    fillStyle: '',
    strokeStyle: '',
    globalAlpha: 1,
    lineWidth: 1,
    direction: 'rtl',
    textAlign: 'center',
    textBaseline: 'middle',
    font: '',
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetY: 0,
  };

  let renderCount = 0;
  let taintedOnce = false;
  const origCreateElement = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    if (tag === 'canvas') {
      return {
        width: 0,
        height: 0,
        getContext: vi.fn(() => ctx),
        toDataURL: vi.fn(() => {
          if (options.taintFirstCanvas && !taintedOnce) {
            taintedOnce = true;
            throw new DOMException('Tainted canvases may not be exported.', 'SecurityError');
          }
          return `data:image/png;base64,render-${++renderCount}`;
        }),
      } as unknown as HTMLCanvasElement;
    }
    return origCreateElement(tag);
  });

  // Bypass jsdom UA guard and record every Image request.
  vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 Chrome/120.0' });
  const requestedImages: Array<{ src: string; crossOrigin: string | null }> = [];
  const currentBehavior = { ...behavior };

  vi.stubGlobal(
    'Image',
    class {
      crossOrigin: string | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      private _src = '';
      get src() {
        return this._src;
      }
      set src(v: string) {
        this._src = v;
        requestedImages.push({ src: v, crossOrigin: this.crossOrigin });
        if (v === LIFEOS_ARTWORK_LOGO_URL) {
          const mode = currentBehavior.logoMode ?? 'error';
          queueMicrotask(() => (mode === 'load' ? this.onload?.() : this.onerror?.()));
          return;
        }
        if (currentBehavior.reciterMode === 'load') {
          queueMicrotask(() => this.onload?.());
        } else if (currentBehavior.reciterMode === 'error') {
          queueMicrotask(() => this.onerror?.());
        }
        // 'hang' deliberately never calls onload or onerror so timeout logic is exercised.
      }
    },
  );

  return {
    ctx,
    requestedImages,
    setBehavior: (patch: Partial<ImageBehavior>) => Object.assign(currentBehavior, patch),
    getRenderCount: () => renderCount,
  };
}

function stubLoadedFonts() {
  const loadMock = vi.fn(async () => [{ status: 'loaded' } as FontFace]);
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { load: loadMock },
  });
  return loadMock;
}

describe('reciter thumbnail key and URL mapping', () => {
  it('maps every reciter in RECITERS (including variants and ali_jaber) to one of the 22 R2 keys', () => {
    expect(RECITER_THUMBNAIL_KEYS.size).toBe(22);

    for (const reciter of RECITERS) {
      const key = resolveReciterThumbnailKey(reciter.id);
      expect(key, `reciter ${reciter.id} should map to a valid key`).not.toBeNull();
      expect(RECITER_THUMBNAIL_KEYS.has(key!)).toBe(true);
      expect(getReciterThumbnailUrl(reciter.id)).toBe(`${RECITER_THUMBNAIL_BASE_URL}${key}.png`);
    }
  });

  it('maps recitation and bitrate variants to the base sheikh key and preserves ali_jaber', () => {
    expect(resolveReciterThumbnailKey('husary_muallim')).toBe('husary');
    expect(resolveReciterThumbnailKey('husary_mujawwad')).toBe('husary');
    expect(resolveReciterThumbnailKey('husary_64')).toBe('husary');
    expect(resolveReciterThumbnailKey('abdulbasit_mujawwad')).toBe('abdulbasit');
    expect(resolveReciterThumbnailKey('abdulbasit_64')).toBe('abdulbasit');
    expect(resolveReciterThumbnailKey('minshawi_mujawwad')).toBe('minshawi');
    expect(resolveReciterThumbnailKey('alafasy_64')).toBe('alafasy');
    expect(resolveReciterThumbnailKey('ali_jaber')).toBe('ali_jaber');
    expect(resolveReciterThumbnailKey('ali_jaber_64')).toBe('ali_jaber');
  });

  it('returns null for missing, unknown, or unsafe reciter IDs', () => {
    expect(resolveReciterThumbnailKey(undefined)).toBeNull();
    expect(resolveReciterThumbnailKey('')).toBeNull();
    expect(resolveReciterThumbnailKey('unknown_reciter')).toBeNull();
    expect(resolveReciterThumbnailKey('../alafasy')).toBeNull();
    expect(getReciterThumbnailUrl('unknown_reciter')).toBeNull();
  });
});

describe('renderQuranArtworkDataUrl font loading, reciter thumbnails, and fallbacks', () => {
  const originalFonts = Object.getOwnPropertyDescriptor(document, 'fonts');

  beforeEach(() => {
    clearQuranArtworkCache();
  });

  afterEach(() => {
    clearQuranArtworkCache();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    if (originalFonts) {
      Object.defineProperty(document, 'fonts', originalFonts);
    } else {
      delete (document as unknown as { fonts?: unknown }).fonts;
    }
  });

  it('awaits document.fonts.load for Amiri and Cairo with a timeout and does not cache renders made without them', async () => {
    const { getRenderCount } = mockCanvasAndBrowser();

    // 1. Simulate fonts timing out on the first render.
    const loadMock = vi.fn(() => new Promise<FontFace[]>(() => {}));
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { load: loadMock },
    });

    const fallbackUrl = await renderQuranArtworkDataUrl({
      surahNumber: 1,
      surahName: 'الفاتحة',
      reciterName: 'مشاري راشد العفاسي',
      size: 256,
      fontTimeoutMs: 20,
    });

    expect(fallbackUrl).toBe('data:image/png;base64,render-1');
    expect(loadMock).toHaveBeenCalledWith(expect.stringContaining('"Amiri"'), 'سورة الفاتحة');
    expect(loadMock).toHaveBeenCalledWith(expect.stringContaining('"Cairo"'), 'مشاري راشد العفاسي');

    // 2. Now fonts are loaded: calling again must NOT return the uncached fallback; it re-renders and caches.
    stubLoadedFonts();

    const goodUrl = await renderQuranArtworkDataUrl({
      surahNumber: 1,
      surahName: 'الفاتحة',
      reciterName: 'مشاري راشد العفاسي',
      size: 256,
      fontTimeoutMs: 20,
    });
    expect(goodUrl).toBe('data:image/png;base64,render-2');
    expect(getRenderCount()).toBe(2);

    // 3. Third call hits the cache (no additional canvas render).
    const cachedUrl = await renderQuranArtworkDataUrl({
      surahNumber: 1,
      surahName: 'الفاتحة',
      reciterName: 'مشاري راشد العفاسي',
      size: 256,
      fontTimeoutMs: 20,
    });
    expect(cachedUrl).toBe('data:image/png;base64,render-2');
    expect(getRenderCount()).toBe(2);
  });

  it('draws only the current reciter thumbnail with crossOrigin=anonymous and bottom-third text + lifeOS logo', async () => {
    const { ctx, requestedImages, getRenderCount } = mockCanvasAndBrowser({
      reciterMode: 'load',
      logoMode: 'load',
    });
    stubLoadedFonts();

    const url = await renderQuranArtworkDataUrl({
      surahNumber: 1,
      surahName: 'الفاتحة',
      reciterId: 'husary_muallim',
      reciterName: 'محمود خليل الحصري (المصحف المعلِّم)',
      size: 512,
      fontTimeoutMs: 20,
      imageTimeoutMs: 50,
    });

    expect(url).toBe('data:image/png;base64,render-1');

    // Only the current reciter (mapped to base key `husary`) was loaded — never all 22.
    const reciterRequests = requestedImages.filter((r) => r.src.startsWith(RECITER_THUMBNAIL_BASE_URL));
    expect(reciterRequests).toEqual([
      { src: `${RECITER_THUMBNAIL_BASE_URL}husary.png`, crossOrigin: 'anonymous' },
    ]);

    // Reciter photo drawn full-bleed as card background, plus lifeOS logo in bottom third.
    expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 512, 512);
    expect(ctx.createLinearGradient).toHaveBeenCalledWith(0, expect.any(Number), 0, 512);

    // Surah name, reciter name, and lifeOS text all drawn in the bottom third (y >= 512 * 0.66).
    const bottomThirdY = 512 * 0.66;
    const surahCall = ctx.fillText.mock.calls.find((c) => c[0] === 'سورة الفاتحة');
    const reciterCall = ctx.fillText.mock.calls.find((c) => c[0] === 'محمود خليل الحصري (المصحف المعلِّم)');
    const brandCall = ctx.fillText.mock.calls.find((c) => c[0] === 'lifeOS');
    expect(surahCall?.[2]).toBeGreaterThanOrEqual(bottomThirdY);
    expect(reciterCall?.[2]).toBeGreaterThanOrEqual(bottomThirdY);
    expect(brandCall?.[2]).toBeGreaterThanOrEqual(bottomThirdY);

    // Successful render is cached on subsequent call.
    const cached = await renderQuranArtworkDataUrl({
      surahNumber: 1,
      surahName: 'الفاتحة',
      reciterId: 'husary_muallim',
      reciterName: 'محمود خليل الحصري (المصحف المعلِّم)',
      size: 512,
      fontTimeoutMs: 20,
      imageTimeoutMs: 50,
    });
    expect(cached).toBe('data:image/png;base64,render-1');
    expect(getRenderCount()).toBe(1);
  });

  it('falls back to generated artwork on error/offline without caching the fallback permanently, then retries later', async () => {
    const { ctx, setBehavior, getRenderCount } = mockCanvasAndBrowser({ reciterMode: 'error' });
    stubLoadedFonts();

    const fallback = await renderQuranArtworkDataUrl({
      surahNumber: 2,
      surahName: 'البقرة',
      reciterId: 'alafasy_64',
      reciterName: 'مشاري راشد العفاسي (حجم أصغر)',
      size: 256,
      fontTimeoutMs: 20,
      imageTimeoutMs: 30,
    });
    expect(fallback).toBe('data:image/png;base64,render-1');
    // Generated fallback uses radial glow + geometric star, not full-bleed photo drawImage.
    expect(ctx.createRadialGradient).toHaveBeenCalledTimes(1);
    expect(ctx.drawImage).not.toHaveBeenCalled();

    // Later session/surah: reciter image is now reachable, so it retries and renders the photo + caches it.
    setBehavior({ reciterMode: 'load' });
    const withPhoto = await renderQuranArtworkDataUrl({
      surahNumber: 2,
      surahName: 'البقرة',
      reciterId: 'alafasy_64',
      reciterName: 'مشاري راشد العفاسي (حجم أصغر)',
      size: 256,
      fontTimeoutMs: 20,
      imageTimeoutMs: 30,
    });
    expect(withPhoto).toBe('data:image/png;base64,render-2');
    expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 256, 256);
    expect(getRenderCount()).toBe(2);

    // Subsequent call now hits cache.
    const cached = await renderQuranArtworkDataUrl({
      surahNumber: 2,
      surahName: 'البقرة',
      reciterId: 'alafasy_64',
      reciterName: 'مشاري راشد العفاسي (حجم أصغر)',
      size: 256,
      fontTimeoutMs: 20,
      imageTimeoutMs: 30,
    });
    expect(cached).toBe('data:image/png;base64,render-2');
    expect(getRenderCount()).toBe(2);
  });

  it('falls back promptly on slow/hanging reciter images and does not cache the fallback render', async () => {
    const { ctx, setBehavior, getRenderCount } = mockCanvasAndBrowser({ reciterMode: 'hang' });
    stubLoadedFonts();

    const fallback = await renderQuranArtworkDataUrl({
      surahNumber: 18,
      surahName: 'الكهف',
      reciterId: 'sudais',
      reciterName: 'عبد الرحمن السديس',
      size: 256,
      fontTimeoutMs: 20,
      imageTimeoutMs: 25,
    });
    expect(fallback).toBe('data:image/png;base64,render-1');
    expect(ctx.drawImage).not.toHaveBeenCalled();

    setBehavior({ reciterMode: 'load' });
    const retried = await renderQuranArtworkDataUrl({
      surahNumber: 18,
      surahName: 'الكهف',
      reciterId: 'sudais',
      reciterName: 'عبد الرحمن السديس',
      size: 256,
      fontTimeoutMs: 20,
      imageTimeoutMs: 25,
    });
    expect(retried).toBe('data:image/png;base64,render-2');
    expect(getRenderCount()).toBe(2);
  });

  it('falls back to a fresh untainted canvas if toDataURL throws SecurityError and does not cache the fallback', async () => {
    const { getRenderCount } = mockCanvasAndBrowser(
      { reciterMode: 'load' },
      { taintFirstCanvas: true },
    );
    stubLoadedFonts();

    const fallback = await renderQuranArtworkDataUrl({
      surahNumber: 36,
      surahName: 'يس',
      reciterId: 'minshawi_mujawwad',
      reciterName: 'محمد صدِّيق المنشاوي (مجوَّد)',
      size: 256,
      fontTimeoutMs: 20,
      imageTimeoutMs: 30,
    });
    expect(fallback).toBe('data:image/png;base64,render-1');

    // Second call retries (since tainted fallback was not cached) and succeeds cleanly.
    const retried = await renderQuranArtworkDataUrl({
      surahNumber: 36,
      surahName: 'يس',
      reciterId: 'minshawi_mujawwad',
      reciterName: 'محمد صدِّيق المنشاوي (مجوَّد)',
      size: 256,
      fontTimeoutMs: 20,
      imageTimeoutMs: 30,
    });
    expect(retried).toBe('data:image/png;base64,render-2');
    expect(getRenderCount()).toBe(2);
  });

  it('caches the current reciter thumbnail in Cache API and reuses it offline on a later session', async () => {
    const { ctx } = mockCanvasAndBrowser({ reciterMode: 'load' });
    stubLoadedFonts();

    const store = new Map<string, Response>();
    const open = vi.fn(async (name: string) => {
      expect(name).toBe(QURAN_RECITER_IMAGE_CACHE);
      return {
        match: vi.fn(async (url: string) => store.get(url)?.clone()),
        put: vi.fn(async (url: string, res: Response) => {
          store.set(url, res.clone());
        }),
      };
    });
    vi.stubGlobal('caches', { open });

    let blobCounter = 0;
    const createObjectURL = vi.fn(() => `blob:reciter-${++blobCounter}`);
    const revokeObjectURL = vi.fn();
    vi.spyOn(URL, 'createObjectURL').mockImplementation(createObjectURL);
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revokeObjectURL);

    const pngBlob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
    const fetchMock = vi.fn(async () => new Response(pngBlob, { status: 200, headers: { 'Content-Type': 'image/png' } }));
    vi.stubGlobal('fetch', fetchMock);

    // Online fetch populates the Cache API entry for `alafasy.png` only.
    const first = await renderQuranArtworkDataUrl({
      surahNumber: 1,
      surahName: 'الفاتحة',
      reciterId: 'alafasy',
      reciterName: 'مشاري راشد العفاسي',
      size: 256,
      fontTimeoutMs: 20,
      imageTimeoutMs: 50,
    });
    expect(first).toBe('data:image/png;base64,render-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      `${RECITER_THUMBNAIL_BASE_URL}alafasy.png`,
      expect.objectContaining({ mode: 'cors' }),
    );
    expect(store.has(`${RECITER_THUMBNAIL_BASE_URL}alafasy.png`)).toBe(true);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:reciter-1');

    // Simulate next session completely offline: in-memory canvas cache cleared and fetch fails.
    clearQuranArtworkCache();
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const offline = await renderQuranArtworkDataUrl({
      surahNumber: 112,
      surahName: 'الإخلاص',
      reciterId: 'alafasy_64',
      reciterName: 'مشاري راشد العفاسي (حجم أصغر)',
      size: 256,
      fontTimeoutMs: 20,
      imageTimeoutMs: 50,
    });
    expect(offline).toBe('data:image/png;base64,render-2');
    // Cache hit served offline without calling fetch again.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(ctx.drawImage).toHaveBeenCalledTimes(2);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:reciter-2');
  });
});
