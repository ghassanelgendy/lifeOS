import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PAUSE_EXPIRY_MS,
  QURAN_LAST_POSITION_KEY,
  QuranPlayerProvider,
  useQuranPlayer,
  useQuranSessionActive,
} from './QuranPlayerProvider';
import { QuranReaderView } from '../components/QuranReaderView';
import { QuranMemorizerMain } from '../components/QuranMemorizerMain';
import { topBackLayer } from '../../../../src/lib/backStack';
import { useUIStore } from '../../../../src/stores/useUIStore';
import {
  cancelDownload,
  getQuranDownloadState,
  removeDownloadedAudio,
  resetQuranAudioDownloader,
  surahDownloadKey,
} from '../services/quranAudioDownloader';
import { resetQuranAudioIndex } from '../services/quranAudioIndex';
import type { Ayah } from '../types/quran';

const mediaMocks = vi.hoisted(() => ({
  showNowPlaying: vi.fn(),
  clearNowPlaying: vi.fn(),
  onMediaAction: vi.fn(() => () => {}),
}));

const apiMocks = vi.hoisted(() => {
  const ayahPageMap = new Map<string, number>([
    ['2:1', 2],
    ['2:2', 2],
    ['2:5', 2],
    ['2:25', 5],
    ['67:1', 562],
    ['67:5', 562],
    ['67:20', 563],
  ]);
  const makeAyah = (surahNumber: number, numberInSurah: number, page: number): Ayah => ({
    number: surahNumber * 1000 + numberInSurah,
    numberInSurah,
    surahNumber,
    textUthmani: `آية ${numberInSurah}`,
    translation: '',
    juz: 1,
    page,
    hizbQuarter: 1,
  });
  return {
    ayahPageMap,
    cachedEnabled: true,
    getCachedAyahPage: vi.fn((surah: number, ayah: number) =>
      apiMocks.cachedEnabled ? ayahPageMap.get(`${surah}:${ayah}`) : undefined,
    ),
    fetchSurahVerses: vi.fn(async (surah: number) => {
      const verses: Ayah[] = [];
      for (const [key, page] of ayahPageMap.entries()) {
        const [s, a] = key.split(':').map(Number);
        if (s === surah) verses.push(makeAyah(s, a, page));
      }
      return verses;
    }),
    fetchPageVerses: vi.fn(async (page: number) => {
      const verses: Ayah[] = [];
      for (const [key, p] of ayahPageMap.entries()) {
        if (p === page) {
          const [s, a] = key.split(':').map(Number);
          verses.push(makeAyah(s, a, p));
        }
      }
      return verses;
    }),
  };
});

vi.mock('../../../../src/lib/quranMediaSession', () => mediaMocks);
vi.mock('../services/quranApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/quranApi')>();
  return {
    ...actual,
    getCachedAyahPage: apiMocks.getCachedAyahPage,
    fetchSurahVerses: apiMocks.fetchSurahVerses,
    fetchPageVerses: apiMocks.fetchPageVerses,
  };
});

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

function QuranScreenStub() {
  const player = useQuranPlayer();
  const navigate = useNavigate();
  return (
    <div>
      <span data-testid="route">quran</span>
      <span data-testid="playing">{String(player.isPlaying)}</span>
      <span data-testid="session">{String(player.sessionActive)}</span>
      <span data-testid="surah">{player.selectedSurah}</span>
      <span data-testid="ayah">{player.audio.currentAyahIndex}</span>
      <button type="button" onClick={() => player.handleSurahChange(2)}>
        pick-baqarah
      </button>
      <button type="button" onClick={() => player.audio.selectAyah(4)}>
        ayah-4
      </button>
      <button type="button" onClick={() => player.audio.play()}>
        play
      </button>
      <button type="button" onClick={() => player.audio.pause()}>
        pause
      </button>
      <button type="button" onClick={() => player.openPlayerSheet()}>
        open-sheet
      </button>
      <button type="button" onClick={() => navigate('/tasks')}>
        go-tasks
      </button>
    </div>
  );
}

function TasksScreenStub() {
  const player = useQuranPlayer();
  const navigate = useNavigate();
  return (
    <div>
      <span data-testid="route">tasks</span>
      <span data-testid="playing">{String(player.isPlaying)}</span>
      <span data-testid="session">{String(player.sessionActive)}</span>
      <span data-testid="surah">{player.selectedSurah}</span>
      <span data-testid="ayah">{player.audio.currentAyahIndex}</span>
      <button type="button" onClick={() => player.audio.play()}>
        play
      </button>
      <button type="button" onClick={() => player.audio.pause()}>
        pause
      </button>
      <button type="button" onClick={() => player.openPlayerSheet()}>
        open-sheet
      </button>
      <button type="button" onClick={() => navigate('/quran')}>
        go-quran
      </button>
    </div>
  );
}

const renderRouter = (initialPath = '/quran') =>
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <QuranPlayerProvider>
        <Routes>
          <Route path="/quran" element={<QuranScreenStub />} />
          <Route path="/tasks" element={<TasksScreenStub />} />
        </Routes>
      </QuranPlayerProvider>
    </MemoryRouter>,
  );

describe('QuranPlayerProvider', () => {
  beforeEach(() => {
    localStorage.clear();
    useUIStore.setState({ quranAutoDownloadAudio: false });
    resetQuranAudioDownloader();
    resetQuranAudioIndex();
    FakeAudio.created = [];
    mediaMocks.showNowPlaying.mockClear();
    mediaMocks.clearNowPlaying.mockClear();
    mediaMocks.onMediaAction.mockClear();
    apiMocks.cachedEnabled = true;
    apiMocks.getCachedAyahPage.mockClear();
    apiMocks.fetchSurahVerses.mockClear();
    apiMocks.fetchPageVerses.mockClear();
    Element.prototype.scrollIntoView = vi.fn();
    window.scrollTo = vi.fn();
    vi.stubGlobal('Audio', FakeAudio);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps playing across route changes without pausing or creating a second audio element', () => {
    renderRouter('/quran');
    fireEvent.click(screen.getByText('pick-baqarah'));
    fireEvent.click(screen.getByText('ayah-4'));
    fireEvent.click(screen.getByText('play'));

    expect(screen.getByTestId('playing').textContent).toBe('true');
    expect(FakeAudio.created).toHaveLength(1);
    const pauseCountBefore = FakeAudio.created[0].pause.mock.calls.length;

    fireEvent.click(screen.getByText('go-tasks'));
    expect(screen.getByTestId('route').textContent).toBe('tasks');
    expect(screen.getByTestId('playing').textContent).toBe('true');
    expect(screen.getByTestId('session').textContent).toBe('true');
    expect(screen.getByTestId('surah').textContent).toBe('2');
    expect(screen.getByTestId('ayah').textContent).toBe('4');
    expect(FakeAudio.created).toHaveLength(1);
    expect(FakeAudio.created[0].pause.mock.calls.length).toBe(pauseCountBefore);

    fireEvent.click(screen.getByText('go-quran'));
    expect(screen.getByTestId('route').textContent).toBe('quran');
    expect(screen.getByTestId('playing').textContent).toBe('true');
    expect(screen.getByTestId('surah').textContent).toBe('2');
    expect(screen.getByTestId('ayah').textContent).toBe('4');
  });

  it('expires a paused session after 20 minutes while keeping currentAyahIndex and clearing lock-screen controls', () => {
    vi.useFakeTimers();
    renderRouter('/quran');
    fireEvent.click(screen.getByText('pick-baqarah'));
    fireEvent.click(screen.getByText('ayah-4'));
    fireEvent.click(screen.getByText('play'));
    fireEvent.click(screen.getByText('pause'));

    expect(screen.getByTestId('session').textContent).toBe('true');
    expect(screen.getByTestId('playing').textContent).toBe('false');

    act(() => {
      vi.advanceTimersByTime(PAUSE_EXPIRY_MS - 1_000);
    });
    expect(screen.getByTestId('session').textContent).toBe('true');

    mediaMocks.clearNowPlaying.mockClear();
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(screen.getByTestId('session').textContent).toBe('false');
    expect(screen.getByTestId('ayah').textContent).toBe('4');
    expect(mediaMocks.clearNowPlaying).toHaveBeenCalled();

    const saved = JSON.parse(localStorage.getItem(QURAN_LAST_POSITION_KEY) || '{}');
    expect(saved.selectedSurah).toBe(2);
    expect(saved.currentAyahIndex).toBe(4);
  });

  it('resumes the same ayah before 20 minutes and cancels the expiry timer', () => {
    vi.useFakeTimers();
    renderRouter('/quran');
    fireEvent.click(screen.getByText('pick-baqarah'));
    fireEvent.click(screen.getByText('ayah-4'));
    fireEvent.click(screen.getByText('play'));
    fireEvent.click(screen.getByText('pause'));

    act(() => {
      vi.advanceTimersByTime(19 * 60 * 1000);
    });
    expect(screen.getByTestId('session').textContent).toBe('true');

    fireEvent.click(screen.getByText('play'));
    expect(screen.getByTestId('playing').textContent).toBe('true');
    expect(screen.getByTestId('ayah').textContent).toBe('4');
    expect(FakeAudio.created[0].src).toContain('002004');

    // Advancing past another 20 minutes while playing must not expire the session.
    act(() => {
      vi.advanceTimersByTime(25 * 60 * 1000);
    });
    expect(screen.getByTestId('playing').textContent).toBe('true');
    expect(screen.getByTestId('session').textContent).toBe('true');
  });

  it('expires an overdue paused session on visibilitychange when background timers were throttled', () => {
    vi.useFakeTimers();
    const start = Date.now();
    renderRouter('/quran');
    fireEvent.click(screen.getByText('play'));
    fireEvent.click(screen.getByText('pause'));
    expect(screen.getByTestId('session').textContent).toBe('true');

    // Jump wall-clock time past deadline without firing setTimeout (simulates throttled background timer).
    vi.setSystemTime(start + PAUSE_EXPIRY_MS + 5_000);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(screen.getByTestId('session').textContent).toBe('false');
  });

  it('handles lifeos:openQuran deep links while off /quran and preserves activeTab via merge write', () => {
    localStorage.setItem(QURAN_LAST_POSITION_KEY, JSON.stringify({ activeTab: 'reader', selectedSurah: 1 }));
    renderRouter('/tasks');

    act(() => {
      window.dispatchEvent(
        new CustomEvent('lifeos:openQuran', {
          detail: { page: 562, surah: 67, ayah: 3, mode: 'reading', tab: 'reader' },
        }),
      );
    });

    expect(screen.getByTestId('surah').textContent).toBe('67');
    expect(screen.getByTestId('ayah').textContent).toBe('3');
    expect(localStorage.getItem('quran_active_page_v1')).toBe('562');
    const saved = JSON.parse(localStorage.getItem(QURAN_LAST_POSITION_KEY) || '{}');
    expect(saved.activeTab).toBe('reader');
    expect(saved.selectedSurah).toBe(67);
    expect(saved.currentAyahIndex).toBe(3);
  });

  it('renders a single portalled lazy QuranPlayerSheet with back-layer registration from any route', async () => {
    renderRouter('/tasks');
    expect(topBackLayer()).toBeUndefined();

    fireEvent.click(screen.getByText('open-sheet'));
    const dialogs = await screen.findAllByRole('dialog', { name: 'مشغل التلاوة' });
    expect(dialogs).toHaveLength(1);
    expect(topBackLayer()).toBeDefined();

    act(() => topBackLayer()!.close());
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'مشغل التلاوة' })).toBeNull());
    expect(topBackLayer()).toBeUndefined();
  });

  it('stops playback and clears lock-screen controls when unmounted (sign-out)', () => {
    const { unmount } = renderRouter('/quran');
    fireEvent.click(screen.getByText('play'));
    expect(FakeAudio.created).toHaveLength(1);
    const pauseBefore = FakeAudio.created[0].pause.mock.calls.length;
    mediaMocks.clearNowPlaying.mockClear();

    unmount();
    expect(FakeAudio.created[0].pause.mock.calls.length).toBeGreaterThan(pauseBefore);
    expect(mediaMocks.clearNowPlaying).toHaveBeenCalled();
  });

  it('does not reset an active paused session when QuranReaderView mounts with stale quran_active_page_v1', () => {
    // Stale page belongs to Surah 1 (page 1), while active paused session is on Surah 67 (page 562).
    localStorage.setItem('quran_active_page_v1', '1');
    const onSelectSurah = vi.fn();

    render(
      <QuranReaderView
        surahNumber={67}
        onSelectSurah={onSelectSurah}
        currentAyahIndex={5}
        onSelectAyah={vi.fn()}
        startAyah={1}
        endAyah={30}
        onStartAyahChange={vi.fn()}
        onEndAyahChange={vi.fn()}
        isAudioPlaying={false}
        isSessionActive={true}
        repeatSettings={{ verseRepeats: 1, rangeRepeats: 1, delaySeconds: 0, autoAdvance: true, blindMode: false }}
        onChangeRepeatSettings={vi.fn()}
      />,
    );

    expect(onSelectSurah).not.toHaveBeenCalled();
    expect(localStorage.getItem('quran_active_page_v1')).toBe('1');
  });

  it('opens the requested page from Khatmah open-reader even while a playback session is active', async () => {
    localStorage.setItem(QURAN_LAST_POSITION_KEY, JSON.stringify({ activeTab: 'reader', selectedSurah: 2 }));
    localStorage.setItem('quran_active_page_v1', '2');
    localStorage.setItem(
      'quran_reading_wird_v1',
      JSON.stringify({ currentPage: 25, pagesPerDay: 4, streakDays: 0 }),
    );

    function Controls() {
      const player = useQuranPlayer();
      return (
        <div>
          <button type="button" onClick={() => player.audio.play()}>
            start-reciting
          </button>
          <button type="button" onClick={() => player.audio.pause()}>
            pause-reciting
          </button>
        </div>
      );
    }

    render(
      <QuranPlayerProvider>
        <Controls />
        <QuranMemorizerMain />
      </QuranPlayerProvider>,
    );

    // Start playing Surah 2 ayah 1 (page 2), then leave reader for Khatmah tab while still playing.
    fireEvent.click(screen.getByText('start-reciting'));
    fireEvent.click(screen.getByRole('button', { name: 'الخاتمة' }));

    // Clicking Khatmah's open-reader button for page 25 (still inside Surah 2, whose first page is 2)
    // must open page 25 without snapping back to Surah 2's recited ayah page 2.
    fireEvent.click(screen.getByRole('button', { name: /فتح ورد التلاوة في المصحف \(ص 25\)/ }));

    await waitFor(() => {
      expect(localStorage.getItem('quran_active_page_v1')).toBe('25');
    });
    expect(screen.getAllByText('ص 25').length).toBeGreaterThan(0);

    // Same check when paused and opening a different surah/page from Khatmah.
    fireEvent.click(screen.getByText('pause-reciting'));
    fireEvent.click(screen.getByRole('button', { name: 'الخاتمة' }));
    fireEvent.click(screen.getByRole('button', { name: /فتح ورد التلاوة في المصحف \(ص 25\)/ }));
    await waitFor(() => {
      expect(localStorage.getItem('quran_active_page_v1')).toBe('25');
    });
    expect(screen.getAllByText('ص 25').length).toBeGreaterThan(0);
  });

  it('opens the requested page for reading/memorization deep links with no marker even during an active session', async () => {
    localStorage.setItem(QURAN_LAST_POSITION_KEY, JSON.stringify({ activeTab: 'reader', selectedSurah: 67 }));
    localStorage.setItem('quran_active_page_v1', '562');
    localStorage.setItem(
      'quran_reading_wird_v1',
      JSON.stringify({ currentPage: 25, pagesPerDay: 4, streakDays: 0 }),
    );
    // Explicitly no quran_reading_marker_v1 stored.

    function Host() {
      const player = useQuranPlayer();
      const navigate = useNavigate();
      return (
        <div>
          <button type="button" onClick={() => player.audio.play()}>
            start-session
          </button>
          <button type="button" onClick={() => player.audio.pause()}>
            pause-session
          </button>
          <button type="button" onClick={() => navigate('/tasks')}>
            to-tasks
          </button>
          <button type="button" onClick={() => navigate('/quran')}>
            to-quran
          </button>
        </div>
      );
    }

    render(
      <MemoryRouter initialEntries={['/quran']}>
        <QuranPlayerProvider>
          <Host />
          <Routes>
            <Route path="/quran" element={<QuranMemorizerMain />} />
            <Route path="/tasks" element={<div>tasks-view</div>} />
          </Routes>
        </QuranPlayerProvider>
      </MemoryRouter>,
    );

    // Start and pause session on Surah 67 (page 562), then navigate away from /quran.
    fireEvent.click(screen.getByText('start-session'));
    fireEvent.click(screen.getByText('pause-session'));
    fireEvent.click(screen.getByText('to-tasks'));
    expect(screen.getByText('tasks-view')).toBeTruthy();

    // Deep link with mode='reading' and no marker (like WeeklyPlanner / Habits / Dashboard):
    // targetAyah falls back to 1 (page 2 of Surah 2), yet the reader must open requested page 25.
    act(() => {
      window.dispatchEvent(
        new CustomEvent('lifeos:openQuran', {
          detail: { page: 25, surah: 2, mode: 'reading', tab: 'reader' },
        }),
      );
    });
    fireEvent.click(screen.getByText('to-quran'));

    await waitFor(() => {
      expect(localStorage.getItem('quran_active_page_v1')).toBe('25');
    });
    expect(screen.getAllByText('ص 25').length).toBeGreaterThan(0);

    // Also verify a mode-only reading deep link (page comes from wird.currentPage, no marker) while playing.
    fireEvent.click(screen.getByText('start-session'));
    fireEvent.click(screen.getByText('to-tasks'));
    act(() => {
      window.dispatchEvent(
        new CustomEvent('lifeos:openQuran', {
          detail: { mode: 'reading', tab: 'reader' },
        }),
      );
    });
    fireEvent.click(screen.getByText('to-quran'));

    await waitFor(() => {
      expect(localStorage.getItem('quran_active_page_v1')).toBe('25');
    });
    expect(screen.getAllByText('ص 25').length).toBeGreaterThan(0);
  });

  it('keeps the browsed page across reader -> other tab -> reader while paused, and derives from session only if playback moved while unmounted', async () => {
    localStorage.setItem(QURAN_LAST_POSITION_KEY, JSON.stringify({ activeTab: 'reader', selectedSurah: 2 }));
    localStorage.setItem('quran_active_page_v1', '2');

    function Controls() {
      const player = useQuranPlayer();
      return (
        <div>
          <button type="button" onClick={() => player.audio.play()}>
            play-btn
          </button>
          <button type="button" onClick={() => player.audio.pause()}>
            pause-btn
          </button>
          <button type="button" onClick={() => player.audio.selectAyah(25)}>
            move-to-ayah-25
          </button>
        </div>
      );
    }

    render(
      <QuranPlayerProvider>
        <Controls />
        <QuranMemorizerMain />
      </QuranPlayerProvider>,
    );

    // Start session on Surah 2 ayah 1 (page 2), pause, then browse to page 3 (still Surah 2).
    fireEvent.click(screen.getByText('play-btn'));
    fireEvent.click(screen.getByText('pause-btn'));
    fireEvent.click(screen.getAllByRole('button', { name: /التالية/ })[0]);
    expect(localStorage.getItem('quran_active_page_v1')).toBe('3');

    // Switch to another tab and back while paused without moving playback: must keep browsed page 3.
    fireEvent.click(screen.getByRole('button', { name: 'الخاتمة' }));
    fireEvent.click(screen.getByRole('button', { name: 'المصحف' }));
    expect(localStorage.getItem('quran_active_page_v1')).toBe('3');
    expect(screen.getAllByText('ص 3').length).toBeGreaterThan(0);

    // Switch to another tab, move playback to ayah 25 (page 5) while unmounted, then return: must derive page 5.
    apiMocks.cachedEnabled = false;
    fireEvent.click(screen.getByRole('button', { name: 'الخاتمة' }));
    fireEvent.click(screen.getByText('move-to-ayah-25'));
    fireEvent.click(screen.getByRole('button', { name: 'المصحف' }));
    await waitFor(() => {
      expect(localStorage.getItem('quran_active_page_v1')).toBe('5');
    });
    expect(screen.getAllByText('ص 5').length).toBeGreaterThan(0);
  });

  it('useQuranSessionActive only re-renders subscribers when sessionActive changes, not on ayah updates', () => {
    const subscriberRenderSpy = vi.fn();

    function SessionOnlySubscriber() {
      const sessionActive = useQuranSessionActive();
      subscriberRenderSpy(sessionActive);
      return <span data-testid="session-only">{String(sessionActive)}</span>;
    }

    function Driver() {
      const player = useQuranPlayer();
      return (
        <div>
          <button type="button" onClick={() => player.audio.play()}>
            play
          </button>
          <button type="button" onClick={() => player.audio.nextAyah()}>
            next
          </button>
          <button type="button" onClick={() => player.audio.pause()}>
            pause
          </button>
          <button type="button" onClick={() => player.audio.stop()}>
            stop
          </button>
        </div>
      );
    }

    render(
      <QuranPlayerProvider>
        <SessionOnlySubscriber />
        <Driver />
      </QuranPlayerProvider>,
    );

    expect(subscriberRenderSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('session-only').textContent).toBe('false');

    fireEvent.click(screen.getByText('play'));
    expect(subscriberRenderSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('session-only').textContent).toBe('true');

    // Ayah changes and pause/resume while session remains active must not re-render the subscriber.
    fireEvent.click(screen.getByText('next'));
    fireEvent.click(screen.getByText('next'));
    fireEvent.click(screen.getByText('pause'));
    fireEvent.click(screen.getByText('play'));
    expect(subscriberRenderSpy).toHaveBeenCalledTimes(2);

    // Stopping ends the session -> subscriber re-renders once with false.
    fireEvent.click(screen.getByText('stop'));
    expect(subscriberRenderSpy).toHaveBeenCalledTimes(3);
    expect(screen.getByTestId('session-only').textContent).toBe('false');
  });

  it('syncs surahNumber from the displayed page when no session is active, but skips during a session and when a session just ended', () => {
    const onSelectSurah = vi.fn();

    // No session: default page 575 (Al-Muddaththir, Surah 74) disagrees with surahNumber=1 -> must sync to 74.
    const { unmount } = render(
      <QuranReaderView
        surahNumber={1}
        onSelectSurah={onSelectSurah}
        currentAyahIndex={1}
        onSelectAyah={vi.fn()}
        startAyah={1}
        endAyah={7}
        onStartAyahChange={vi.fn()}
        onEndAyahChange={vi.fn()}
        isAudioPlaying={false}
        isSessionActive={false}
        memorizationPage={575}
        repeatSettings={{ verseRepeats: 1, rangeRepeats: 1, delaySeconds: 0, autoAdvance: true, blindMode: false }}
        onChangeRepeatSettings={vi.fn()}
      />,
    );
    expect(onSelectSurah).toHaveBeenCalledWith(74);
    unmount();

    // Active session on Surah 67 while displaying page 1: must NOT sync while active,
    // and must NOT fire merely because isSessionActive transitions true -> false.
    localStorage.setItem('quran_active_page_v1', '1');
    const onSelectSurahSession = vi.fn();
    const baseProps = {
      surahNumber: 67,
      onSelectSurah: onSelectSurahSession,
      currentAyahIndex: 5,
      onSelectAyah: vi.fn(),
      startAyah: 1,
      endAyah: 30,
      onStartAyahChange: vi.fn(),
      onEndAyahChange: vi.fn(),
      isAudioPlaying: false,
      repeatSettings: { verseRepeats: 1, rangeRepeats: 1, delaySeconds: 0, autoAdvance: true, blindMode: false },
      onChangeRepeatSettings: vi.fn(),
    };

    const { rerender } = render(<QuranReaderView {...baseProps} isSessionActive={true} />);
    expect(onSelectSurahSession).not.toHaveBeenCalled();

    // Session ends (e.g. 20-min pause expiry or stop): must NOT clobber surahNumber=67 just because session ended.
    rerender(<QuranReaderView {...baseProps} isSessionActive={false} />);
    expect(onSelectSurahSession).not.toHaveBeenCalled();

    // Even an unrelated rerender on the same page after session end must not trigger sync.
    rerender(<QuranReaderView {...baseProps} onSelectSurah={(id) => onSelectSurahSession(id)} isSessionActive={false} />);
    expect(onSelectSurahSession).not.toHaveBeenCalled();

    // Once no session is active and the displayed page actually changes, surah sync resumes.
    act(() => {
      localStorage.setItem('quran_active_page_v1', '575');
      window.dispatchEvent(new Event('quran_active_page_updated'));
    });
    expect(onSelectSurahSession).toHaveBeenCalledWith(74);
  });

  it('auto-downloads only the playing surah when quranAutoDownloadAudio is enabled and does nothing when OFF', async () => {
    const store = new Map<string, Response>();
    vi.stubGlobal('caches', {
      open: vi.fn(async () => ({
        keys: vi.fn(async () => Array.from(store.keys(), (url) => ({ url } as Request))),
        match: vi.fn(async (url: string) => store.get(url)?.clone()),
        put: vi.fn(async (url: string, res: Response) => {
          store.set(url, res);
        }),
        delete: vi.fn(async () => true),
      })),
    });
    const fetchMock = vi.fn(async () => new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } }));
    vi.stubGlobal('fetch', fetchMock);

    // Default OFF: playing Surah 1 (7 ayahs) triggers zero background downloads.
    renderRouter('/quran');
    fireEvent.click(screen.getByText('play'));
    await new Promise((r) => setTimeout(r, 20));
    expect(fetchMock).not.toHaveBeenCalled();

    // Turning the setting ON triggers background download for Surah 1 only (7 ayahs).
    act(() => {
      useUIStore.getState().setQuranAutoDownloadAudio(true);
    });
    await waitFor(() => {
      expect(store.size).toBe(7);
    });
    expect(fetchMock).toHaveBeenCalledTimes(7);
    expect(Array.from(store.keys()).every((u) => u.includes('/001'))).toBe(true);
  });

  it('does not automatically re-download the playing surah on next play after stopping or deleting it in the same session', async () => {
    const store = new Map<string, Response>();
    vi.stubGlobal('caches', {
      open: vi.fn(async () => ({
        keys: vi.fn(async () => Array.from(store.keys(), (url) => ({ url } as Request))),
        match: vi.fn(async (url: string) => store.get(url)?.clone()),
        put: vi.fn(async (url: string, res: Response) => {
          store.set(url, res);
        }),
        delete: vi.fn(async (url: string) => store.delete(url)),
      })),
    });

    let blockFirst = true;
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      if (blockFirst) {
        blockFirst = false;
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        });
      }
      return Promise.resolve(new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } }));
    });
    vi.stubGlobal('fetch', fetchMock);
    useUIStore.setState({ quranAutoDownloadAudio: true });

    renderRouter('/quran');

    // Start playing Surah 1 -> auto-download begins.
    fireEvent.click(screen.getByText('play'));
    await waitFor(() =>
      expect(getQuranDownloadState().activeKey).toBe(surahDownloadKey('Alafasy_128kbps', 1)),
    );

    // User stops the download, pauses, and plays again -> must NOT re-download Surah 1 in this session.
    act(() => {
      cancelDownload(surahDownloadKey('Alafasy_128kbps', 1));
    });
    await waitFor(() => expect(getQuranDownloadState().activeKey).toBeNull());

    const callsAfterStop = fetchMock.mock.calls.length;
    fireEvent.click(screen.getByText('pause'));
    fireEvent.click(screen.getByText('play'));
    await new Promise((r) => setTimeout(r, 20));
    expect(fetchMock.mock.calls.length).toBe(callsAfterStop);

    // Switch to Surah 2, let auto-download complete or delete it, then pause -> play -> must NOT re-download.
    fireEvent.click(screen.getByText('pick-baqarah'));
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(callsAfterStop));
    await act(async () => {
      await removeDownloadedAudio({ kind: 'surah', subfolder: 'Alafasy_128kbps', surahNumber: 2 });
    });

    const callsAfterDelete = fetchMock.mock.calls.length;
    fireEvent.click(screen.getByText('pause'));
    fireEvent.click(screen.getByText('play'));
    await new Promise((r) => setTimeout(r, 20));
    expect(fetchMock.mock.calls.length).toBe(callsAfterDelete);
  });
});
