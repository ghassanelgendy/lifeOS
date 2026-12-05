import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RestBar, useRestTimer } from './RestTimer';

const calls = vi.hoisted(() => [] as string[]);
vi.mock('../../lib/nativeBridge', () => ({ triggerHaptics: async () => void calls.push('buzz') }));
vi.mock('../../lib/restAlert', () => ({
  scheduleRestAlert: async () => void calls.push('schedule'),
  cancelRestAlert: async () => void calls.push('cancel'),
}));

function Harness() {
  const rest = useRestTimer();
  return (
    <>
      <button onClick={() => rest.start(90, 'Bench')}>go</button>
      <RestBar rest={rest} />
    </>
  );
}

describe('rest timer', () => {
  beforeEach(() => { vi.useFakeTimers(); calls.length = 0; });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('counts down, buzzes once at the end and cancels the alert when closed', () => {
    render(<Harness />);
    fireEvent.click(screen.getByText('go'));
    expect(screen.getByRole('timer').textContent).toContain('1:30');
    act(() => void vi.advanceTimersByTime(30_000));
    expect(screen.getByRole('timer').textContent).toContain('1:00');
    act(() => void vi.advanceTimersByTime(70_000));
    expect(screen.getByRole('timer').textContent).toBe('Rest over');
    expect(calls).toEqual(['schedule', 'buzz']);
    fireEvent.click(screen.getByText('Close'));
    expect(calls).toEqual(['schedule', 'buzz', 'cancel']);
    expect(screen.queryByRole('timer')).toBeNull();
  });
});
