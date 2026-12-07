// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { requestFocusManualRecord } from '../lib/focusSessionEvents';
import { useFocusSessionStore } from '../stores/useFocusSessionStore';
import { FocusSessionManager } from './FocusSessionManager';

const mutate = vi.fn();
vi.mock('../hooks/useTasks', () => ({ useUpdateTask: () => ({ mutate }) }));

beforeEach(() => {
  mutate.mockClear();
  useFocusSessionStore.setState({
    currentPhase: 'focus', focusDuration: 25, secondsLeft: 25 * 60, isRunning: true, cycleCount: 0,
    selectedTask: { id: 't1', title: 'Read', focusTimeSeconds: 100 },
  });
});
afterEach(cleanup);

it('credits only the time worked when a session is recorded early', () => {
  render(<FocusSessionManager />);
  act(() => useFocusSessionStore.setState({ secondsLeft: 25 * 60 - 90 }));
  act(() => requestFocusManualRecord());
  expect(mutate).toHaveBeenCalledTimes(1);
  expect(mutate.mock.calls[0][0]).toEqual({ id: 't1', data: { focus_time_seconds: 190 } });
  expect(useFocusSessionStore.getState().currentPhase).toBe('shortBreak');
});

it('credits the whole session once when the timer runs out', () => {
  render(<FocusSessionManager />);
  act(() => useFocusSessionStore.setState({ secondsLeft: 0 }));
  expect(mutate).toHaveBeenCalledTimes(1);
  expect(mutate.mock.calls[0][0]).toEqual({ id: 't1', data: { focus_time_seconds: 1600 } });
});
