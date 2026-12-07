import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enqueuePlanAction, pendingPlanActions, type PlanAction } from '../lib/planActions';
import { useUIStore } from '../stores/useUIStore';
import { PlanHabitSync } from './PlanHabitSync';

const log = vi.hoisted(() => vi.fn());
const user = vi.hoisted(() => ({ id: 'u1' }));
const habits = vi.hoisted(() => [{ id: 'h1', user_id: 'u1' }]);
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user }) }));
vi.mock('../hooks/useHabits', () => ({ useHabits: () => ({ data: habits }), useLogHabit: () => ({ mutateAsync: log }) }));
vi.mock('../lib/offlineSync', () => ({ isOnline: () => false }));
vi.mock('../lib/planSync', () => ({ requestPlanSync: vi.fn(), syncPlanSchedules: async () => false }));
vi.mock('../lib/supabase', () => ({ supabase: {} }));

const press: PlanAction = { userId: 'u1', action: 'done', source: 'gym', habitId: 'h1', date: '2026-04-13', at: Date.now() };
const mount = () => render(<QueryClientProvider client={new QueryClient()}><PlanHabitSync /></QueryClientProvider>);

describe('presses on plan reminders', () => {
  beforeEach(() => {
    localStorage.clear();
    log.mockReset();
    useUIStore.setState({ isRemoteUiSettingsReady: true, skippedWorkoutDays: [] });
  });
  afterEach(cleanup);

  it('ticks the habit once and forgets the press', async () => {
    log.mockResolvedValue(undefined);
    enqueuePlanAction(press);
    mount();
    await waitFor(() => expect(pendingPlanActions('u1')).toEqual([]));
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith({ habitId: 'h1', date: '2026-04-13', completed: true });
  });

  it('keeps a press that could not be applied', async () => {
    log.mockRejectedValue(new Error('no'));
    enqueuePlanAction(press);
    mount();
    await waitFor(() => expect(log).toHaveBeenCalled());
    expect(pendingPlanActions('u1')).toHaveLength(1);
  });

  it('skips the gym day on "Not going"', async () => {
    enqueuePlanAction({ ...press, action: 'skip' });
    mount();
    await waitFor(() => expect(pendingPlanActions('u1')).toEqual([]));
    expect(useUIStore.getState().skippedWorkoutDays).toEqual(['2026-04-13']);
    expect(log).not.toHaveBeenCalled();
  });
});
