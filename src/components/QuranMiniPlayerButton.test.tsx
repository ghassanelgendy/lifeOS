import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QuranMiniPlayerButton } from './QuranMiniPlayerButton';
import {
  PAUSE_EXPIRY_MS,
  QuranPlayerProvider,
  useQuranPlayer,
} from '../../lib/quran-memorizer/src/player/QuranPlayerProvider';

vi.mock('../lib/quranMediaSession', () => ({
  showNowPlaying: vi.fn(),
  clearNowPlaying: vi.fn(),
  onMediaAction: vi.fn(() => () => {}),
}));

class FakeAudio {
  src = '';
  playbackRate = 1;
  currentTime = 0;
  onended: (() => void) | null = null;
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
}

function Harness({ variant = 'web-desktop' as const }: { variant?: 'web-mobile' | 'web-desktop' | 'ios' | 'android' }) {
  const player = useQuranPlayer();
  return (
    <div>
      <button type="button" onClick={() => player.audio.play()}>
        start
      </button>
      <button type="button" onClick={() => player.audio.stop()}>
        stop
      </button>
      <span data-testid="playing">{String(player.isPlaying)}</span>
      <span data-testid="sheet">{String(player.playerSheetOpen)}</span>
      <QuranMiniPlayerButton variant={variant} />
    </div>
  );
}

describe('QuranMiniPlayerButton', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('Audio', FakeAudio);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows only when a playback session exists and hides on stop or 20-minute expiry', () => {
    vi.useFakeTimers();
    render(
      <QuranPlayerProvider>
        <Harness variant="web-mobile" />
      </QuranPlayerProvider>,
    );

    expect(document.querySelector('[data-quran-mini-player]')).toBeNull();

    fireEvent.click(screen.getByText('start'));
    const mini = document.querySelector('[data-quran-mini-player]') as HTMLButtonElement;
    expect(mini).not.toBeNull();

    // Tap toggles to paused; button stays visible during the 20-minute window.
    fireEvent.pointerDown(mini);
    fireEvent.pointerUp(mini);
    fireEvent.click(mini);
    expect(screen.getByTestId('playing').textContent).toBe('false');
    expect(document.querySelector('[data-quran-mini-player]')).not.toBeNull();

    // After 20 minutes paused, session expires and button disappears.
    act(() => {
      vi.advanceTimersByTime(PAUSE_EXPIRY_MS);
    });
    expect(document.querySelector('[data-quran-mini-player]')).toBeNull();

    // Starting again and stopping removes the button immediately.
    fireEvent.click(screen.getByText('start'));
    expect(document.querySelector('[data-quran-mini-player]')).not.toBeNull();
    fireEvent.click(screen.getByText('stop'));
    expect(document.querySelector('[data-quran-mini-player]')).toBeNull();
  });

  it('opens the player controls on long press without toggling playback', () => {
    vi.useFakeTimers();
    render(
      <QuranPlayerProvider>
        <Harness variant="ios" />
      </QuranPlayerProvider>,
    );

    fireEvent.click(screen.getByText('start'));
    const mini = document.querySelector('[data-quran-mini-player]') as HTMLButtonElement;
    expect(screen.getByTestId('playing').textContent).toBe('true');

    fireEvent.pointerDown(mini, { pointerType: 'touch', button: 0 });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    fireEvent.pointerUp(mini);
    fireEvent.click(mini);

    expect(screen.getByTestId('sheet').textContent).toBe('true');
    expect(screen.getByTestId('playing').textContent).toBe('true');
  });

  it('opens the player controls on desktop right-click without toggling playback', async () => {
    render(
      <QuranPlayerProvider>
        <Harness variant="web-desktop" />
      </QuranPlayerProvider>,
    );

    fireEvent.click(screen.getByText('start'));
    const mini = document.querySelector('[data-quran-mini-player]') as HTMLButtonElement;
    expect(screen.getByTestId('playing').textContent).toBe('true');

    fireEvent.pointerDown(mini, { pointerType: 'mouse', button: 2 });
    fireEvent.contextMenu(mini);

    await waitFor(() => expect(screen.getByTestId('sheet').textContent).toBe('true'));
    expect(screen.getByTestId('playing').textContent).toBe('true');
  });
});
