import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QuranPlayerSheet, SWIPE_DISMISS_THRESHOLD } from './QuranPlayerSheet';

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
