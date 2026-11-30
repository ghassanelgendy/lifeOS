import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useQuranAudio } from '../../lib/quran-memorizer/src/hooks/useQuranAudio';

class FakeAudio {
  static created: FakeAudio[] = [];
  src = '';
  playbackRate = 1;
  currentTime = 0;
  onended: (() => void) | null = null;
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
  constructor() {
    FakeAudio.created.push(this);
  }
}

const reciter = { id: 'husary', name: 'الحصري', subfolder: 'Husary_128kbps' };
const settings = { verseRepeats: 1, rangeRepeats: 1, delaySeconds: 0, autoAdvance: true, blindMode: false };

describe('useQuranAudio', () => {
  beforeEach(() => {
    FakeAudio.created = [];
    vi.stubGlobal('Audio', FakeAudio);
  });
  afterEach(() => vi.unstubAllGlobals());

  const setup = () =>
    renderHook(
      (range: { startAyah: number; endAyah: number }) =>
        useQuranAudio({ reciter, surahNumber: 2, repeatSettings: settings, ...range }),
      { initialProps: { startAyah: 1, endAyah: 3 } },
    );

  const finishAyah = () => act(() => FakeAudio.created[0].onended!());

  it('plays through the range on one audio element and then ends the session', () => {
    const { result } = setup();
    act(() => result.current.play());
    finishAyah();
    finishAyah();
    expect(result.current.currentAyahIndex).toBe(3);
    expect(FakeAudio.created).toHaveLength(1);
    expect(result.current.sessionActive).toBe(true);
    finishAyah();
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.sessionActive).toBe(false);
  });

  it('uses a range end changed during playback', () => {
    const { result, rerender } = setup();
    act(() => result.current.play());
    rerender({ startAyah: 1, endAyah: 1 });
    finishAyah();
    expect(result.current.isPlaying).toBe(false);
  });

  it('jumps to the new start when the range moves past the current ayah', () => {
    const { result, rerender } = setup();
    act(() => result.current.play());
    rerender({ startAyah: 5, endAyah: 7 });
    expect(result.current.currentAyahIndex).toBe(5);
    expect(FakeAudio.created[0].src).toContain('002005');
  });

  it('recites a selected ayah straight away while playing', () => {
    const { result } = setup();
    act(() => result.current.play());
    act(() => result.current.selectAyah(2));
    expect(FakeAudio.created[0].src).toContain('002002');
  });

  it('keeps the session while paused and drops it on stop', () => {
    const { result } = setup();
    act(() => result.current.play());
    act(() => result.current.pause());
    expect(result.current.sessionActive).toBe(true);
    act(() => result.current.stop());
    expect(result.current.sessionActive).toBe(false);
  });
});
