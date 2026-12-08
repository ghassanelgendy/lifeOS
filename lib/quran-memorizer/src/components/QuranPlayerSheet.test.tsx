import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QuranPlayerSheet, SWIPE_DISMISS_THRESHOLD } from './QuranPlayerSheet';
import { SURAHS } from '../services/quranData';
import { getAyahAudioUrl } from '../services/quranApi';
import { resetQuranAudioIndex } from '../services/quranAudioIndex';

vi.mock('./ReciterDownloads', () => ({
  ReciterDownloads: () => <div data-testid="reciter-downloads" />,
}));

const baseProps = () => ({
  surahName: 'الفاتحة',
  surahNumber: 1,
  sleepMinutes: 0,
  onSetSleepTimer: vi.fn(),
  versesCount: 7,
  startAyah: 1,
  endAyah: 7,
  onChangeRange: vi.fn(),
  reciter: { id: 'alafasy', name: 'مشاري راشد العفاسي', shortName: 'العفاسي', subfolder: 'Alafasy_128kbps' },
  onSelectReciter: vi.fn(),
  isPlaying: false,
  currentAyahIndex: 1,
  currentVerseRepeat: 1,
  currentRangeLoop: 1,
  playbackRate: 1,
  repeatSettings: { verseRepeats: 1, rangeRepeats: 1, delaySeconds: 0, autoAdvance: true, blindMode: false },
  onChangeRepeatSettings: vi.fn(),
  onTogglePlayPause: vi.fn(),
  onStop: vi.fn(),
  onNext: vi.fn(),
  onPrev: vi.fn(),
  onChangeSpeed: vi.fn(),
  onClose: vi.fn(),
});

function swipe(target: Element, startY: number, endY: number, startX = 100, endX = 100) {
  fireEvent.touchStart(target, { touches: [{ clientX: startX, clientY: startY }] });
  fireEvent.touchMove(target, { touches: [{ clientX: endX, clientY: endY }] });
  fireEvent.touchEnd(target, { changedTouches: [{ clientX: endX, clientY: endY }] });
}

describe('QuranPlayerSheet swipe-down dismiss', () => {
  it('follows the finger and dismisses when dragged past the threshold', () => {
    const props = baseProps();
    render(<QuranPlayerSheet {...props} />);
    const dialog = screen.getByRole('dialog', { name: 'مشغل التلاوة' });

    fireEvent.touchStart(dialog, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchMove(dialog, { touches: [{ clientX: 100, clientY: 100 + SWIPE_DISMISS_THRESHOLD + 20 }] });
    expect(dialog.style.transform).toBe(`translateY(${SWIPE_DISMISS_THRESHOLD + 20}px)`);

    fireEvent.touchEnd(dialog);
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('snaps back and does not dismiss when released below the threshold', () => {
    const props = baseProps();
    render(<QuranPlayerSheet {...props} />);
    const dialog = screen.getByRole('dialog', { name: 'مشغل التلاوة' });

    const shortDrag = SWIPE_DISMISS_THRESHOLD - 30;
    fireEvent.touchStart(dialog, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchMove(dialog, { touches: [{ clientX: 100, clientY: 100 + shortDrag }] });
    expect(dialog.style.transform).toBe(`translateY(${shortDrag}px)`);

    fireEvent.touchEnd(dialog);
    expect(props.onClose).not.toHaveBeenCalled();
    expect(dialog.style.transform).toBe('translateY(0px)');
  });

  it('does not hijack drags inside horizontal chip scrollers, selects, or scrolled body', () => {
    const props = baseProps();
    render(<QuranPlayerSheet {...props} />);
    const dialog = screen.getByRole('dialog', { name: 'مشغل التلاوة' });

    // Horizontal chip strip ([data-hscroll])
    const chip = dialog.querySelector('[data-hscroll] button')!;
    swipe(chip, 100, 260);
    expect(props.onClose).not.toHaveBeenCalled();

    // Select element
    const select = dialog.querySelector('select')!;
    swipe(select, 100, 260);
    expect(props.onClose).not.toHaveBeenCalled();

    // Scrolled body (scrollTop > 0)
    const scrollBody = dialog.querySelector('.overflow-y-auto') as HTMLElement;
    Object.defineProperty(scrollBody, 'scrollTop', { value: 60, configurable: true });
    swipe(scrollBody, 100, 260);
    expect(props.onClose).not.toHaveBeenCalled();

    // Horizontal swipe on dialog
    swipe(dialog, 100, 130, 100, 260);
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('still dismisses via backdrop tap and X button', () => {
    const props = baseProps();
    render(<QuranPlayerSheet {...props} />);
    const dialog = screen.getByRole('dialog', { name: 'مشغل التلاوة' });

    fireEvent.click(screen.getByRole('button', { name: 'إغلاق' }));
    expect(props.onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(dialog.parentElement!);
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });
});

describe('QuranPlayerSheet offline indicators and artwork', () => {
  afterEach(() => {
    resetQuranAudioIndex();
    vi.unstubAllGlobals();
  });

  it('shows surah and whole-mushaf saved indicators in the reciter picker and player without rescanning on reopen', async () => {
    const cachedUrls: string[] = [];
    // Surah 1 (Al-Fatiha, 7 ayahs) saved for Alafasy
    for (let a = 1; a <= 7; a++) {
      cachedUrls.push(getAyahAudioUrl('Alafasy_128kbps', 1, a));
    }
    // Whole mushaf saved for Husary
    for (const s of SURAHS) {
      for (let a = 1; a <= s.versesCount; a++) {
        cachedUrls.push(getAyahAudioUrl('Husary_128kbps', s.id, a));
      }
    }

    const keys = vi.fn(async () => cachedUrls.map((url) => ({ url } as Request)));
    vi.stubGlobal('caches', { open: vi.fn(async () => ({ keys })) });

    const { unmount } = render(<QuranPlayerSheet {...baseProps()} />);

    await waitFor(() => {
      expect(screen.getByTestId('player-offline-badge').textContent).toContain('السورة محفوظة');
    });

    const alafasyOpt = screen.getByRole('option', { name: /مشاري راشد العفاسي · السورة محفوظة/ });
    const husaryOpt = screen.getByRole('option', { name: /محمود خليل الحصري · المصحف محفوظ/ });
    const sudaisOpt = screen.getByRole('option', { name: 'عبد الرحمن السديس' });
    expect(alafasyOpt).toBeTruthy();
    expect(husaryOpt).toBeTruthy();
    expect(sudaisOpt).toBeTruthy();
    expect(keys).toHaveBeenCalledTimes(1);

    // Reopening the sheet reuses the in-memory index with zero extra cache.keys() scans.
    unmount();
    render(
      <QuranPlayerSheet
        {...baseProps()}
        reciter={{ id: 'husary', name: 'محمود خليل الحصري', shortName: 'الحصري', subfolder: 'Husary_128kbps' }}
      />,
    );
    expect(screen.getByTestId('player-offline-badge').textContent).toContain('المصحف محفوظ');
    expect(keys).toHaveBeenCalledTimes(1);
  });

  it('renders generated per-surah Arabic artwork with the lifeOS logo as fallback', () => {
    render(<QuranPlayerSheet {...baseProps()} />);
    const artwork = screen.getByTestId('quran-surah-artwork');
    expect(artwork.textContent).toContain('سورة الفاتحة');
    expect(artwork.textContent).toContain('مشاري راشد العفاسي');
    const logo = artwork.querySelector('img[alt="lifeOS"]');
    expect(logo?.getAttribute('src')).toBe('/brand/lifeos-mark-outline.svg');
  });

  it('displays the loaded reciter thumbnail with bottom-third text and falls back cleanly on image error', async () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 Chrome/120.0' });
    vi.stubGlobal(
      'Image',
      class {
        crossOrigin: string | null = null;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_v: string) {
          queueMicrotask(() => this.onload?.());
        }
      },
    );

    render(
      <QuranPlayerSheet
        {...baseProps()}
        reciter={{
          id: 'husary_64',
          name: 'محمود خليل الحصري (حجم أصغر)',
          shortName: 'الحصري',
          subfolder: 'Husary_64kbps',
        }}
      />,
    );

    const thumb = await screen.findByTestId('quran-reciter-thumbnail');
    expect(thumb.getAttribute('src')).toContain('/quran/reciters/husary.png');
    expect(thumb.getAttribute('crossorigin')).toBe('anonymous');

    const artwork = screen.getByTestId('quran-surah-artwork');
    expect(artwork.textContent).toContain('سورة الفاتحة');
    expect(artwork.textContent).toContain('محمود خليل الحصري (حجم أصغر)');
    expect(artwork.querySelector('img[alt="lifeOS"]')?.getAttribute('src')).toBe('/brand/lifeos-mark-outline.svg');

    // Image render error immediately falls back to the generated geometric card.
    fireEvent.error(thumb);
    await waitFor(() => {
      expect(screen.queryByTestId('quran-reciter-thumbnail')).toBeNull();
    });
    expect(screen.getByTestId('quran-surah-artwork').textContent).toContain('سورة الفاتحة');
  });
});
