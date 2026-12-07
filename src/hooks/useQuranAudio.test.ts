import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useQuranAudio } from '../../lib/quran-memorizer/src/hooks/useQuranAudio';

class FakeAudio {
  static created: FakeAudio[] = [];
  src = '';
  playbackRate = 1;
  currentTime = 0;
  onended: (() => void) | null = null;
  static failures = 0;
  play = vi.fn(() => (FakeAudio.failures-- > 0 ? Promise.reject(new Error('offline')) : Promise.resolve()));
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
    FakeAudio.failures = 0;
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

  it('plays the downloaded copy when the network one cannot start', async () => {
    const stored = new Map([['https://everyayah.com/data/Husary_128kbps/002001.mp3', new Response(new Blob(['a']))]]);
    vi.stubGlobal('caches', { open: async () => ({ match: async (url: string) => stored.get(url)?.clone() }) });
    URL.createObjectURL = vi.fn(() => 'blob:saved');
    URL.revokeObjectURL = vi.fn();
    const { result } = setup();
    FakeAudio.failures = 1;
    await act(async () => result.current.play());
    await vi.waitFor(() => expect(FakeAudio.created[0].src).toBe('blob:saved'));
    expect(result.current.isPlaying).toBe(true);
  });

  it('asks to continue at the end of the range and keeps playing if it moved on', () => {
    const onRangeEnd = vi.fn(() => true);
    const { result } = renderHook(() =>
      useQuranAudio({ reciter, surahNumber: 2, startAyah: 1, endAyah: 1, repeatSettings: settings, onRangeEnd }));
    act(() => result.current.play());
    finishAyah();
    expect(onRangeEnd).toHaveBeenCalledOnce();
    expect(result.current.isPlaying).toBe(true);
  });

  it('pauses when the sleep timer ends', () => {
    vi.useFakeTimers();
    const { result } = setup();
    act(() => result.current.play());
    act(() => result.current.setSleepTimer(10));
    act(() => vi.advanceTimersByTime(10 * 60_000));
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.sleepMinutes).toBe(0);
    vi.useRealTimers();
  });

  it('keeps the session while paused and drops it on stop', () => {
    const { result } = setup();
    act(() => result.current.play());
    act(() => result.current.pause());
    expect(result.current.sessionActive).toBe(true);
    act(() => result.current.stop());
    expect(result.current.sessionActive).toBe(false);
  });

  it('endSession clears session, sleep timer and repeats without resetting currentAyahIndex', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useQuranAudio({
        reciter,
        surahNumber: 2,
        startAyah: 1,
        endAyah: 5,
        repeatSettings: { ...settings, verseRepeats: 3, delaySeconds: 2 },
      }),
    );
    act(() => result.current.play());
    act(() => result.current.selectAyah(3));
    finishAyah(); // advances to repeat 2/3 and starts delay timer
    expect(result.current.currentVerseRepeat).toBe(2);
    expect(result.current.isDelaying).toBe(true);
    act(() => result.current.setSleepTimer(15));
    expect(result.current.sleepMinutes).toBe(15);

    act(() => result.current.endSession());
    expect(result.current.sessionActive).toBe(false);
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.isDelaying).toBe(false);
    expect(result.current.sleepMinutes).toBe(0);
    expect(result.current.currentVerseRepeat).toBe(1);
    expect(result.current.currentRangeLoop).toBe(1);
    expect(result.current.currentAyahIndex).toBe(3);

    // Resuming restarts the preserved ayah.
    act(() => result.current.play());
    expect(result.current.currentAyahIndex).toBe(3);
    expect(FakeAudio.created[0].src).toContain('002003');
    vi.useRealTimers();
  });
});
