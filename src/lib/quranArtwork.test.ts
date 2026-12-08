import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearQuranArtworkCache, renderQuranArtworkDataUrl } from './quranArtwork';

function mockCanvasAndBrowser() {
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
  const origCreateElement = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    if (tag === 'canvas') {
      return {
        width: 0,
        height: 0,
        getContext: vi.fn(() => ctx),
        toDataURL: vi.fn(() => `data:image/png;base64,render-${++renderCount}`),
      } as unknown as HTMLCanvasElement;
    }
    return origCreateElement(tag);
  });

  // Bypass jsdom UA guard and stub Image so loadBrandLogo resolves immediately.
  vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 Chrome/120.0' });
  vi.stubGlobal(
    'Image',
    class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onerror?.());
      }
    },
  );

  return { getRenderCount: () => renderCount };
}

describe('renderQuranArtworkDataUrl font loading and caching', () => {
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
    const loadedLoadMock = vi.fn(async () => [{ status: 'loaded' } as FontFace]);
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { load: loadedLoadMock },
    });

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
});
