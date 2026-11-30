import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QuranDockButton } from './QuranDockButton';

describe('QuranDockButton', () => {
  afterEach(() => vi.useRealTimers());

  const dock = () => ({ isPlaying: false, progress: 0, toggle: vi.fn(), openPlayer: vi.fn() });

  it('toggles playback on a tap', () => {
    const d = dock();
    render(<QuranDockButton dock={d} />);
    const button = screen.getByRole('button');
    fireEvent.pointerDown(button);
    fireEvent.pointerUp(button);
    fireEvent.click(button);
    expect(d.toggle).toHaveBeenCalledTimes(1);
    expect(d.openPlayer).not.toHaveBeenCalled();
  });

  it('opens the player on a long press without toggling', () => {
    vi.useFakeTimers();
    const d = dock();
    render(<QuranDockButton dock={d} />);
    const button = screen.getByRole('button');
    fireEvent.pointerDown(button);
    vi.advanceTimersByTime(500);
    fireEvent.pointerUp(button);
    fireEvent.click(button);
    expect(d.openPlayer).toHaveBeenCalledTimes(1);
    expect(d.toggle).not.toHaveBeenCalled();
  });
});
