import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HabitStatsModal } from '../HabitStatsModal';
import { planHabitId } from '../../lib/planHabits';
import type { Habit } from '../../types/schema';
import { PlanIntegrationCard } from './PlanIntegrationCard';

const U = '00000000-0000-4000-8000-000000000001';
const state = vi.hoisted(() => ({ supported: false, logs: [] as { date: string; completed: boolean }[] }));
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: '00000000-0000-4000-8000-000000000001' } }) }));
vi.mock('../../hooks/useHabits', () => ({ useHabitLogs: () => ({ data: state.logs, isLoading: false }) }));
vi.mock('../../hooks/usePlanHabits', () => ({
  usePlanSupport: () => state.supported,
  usePlanAnchors: () => ({ data: [] }),
  useSetPlanHabit: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
}));

afterEach(cleanup);

describe('plan habits on screen', () => {
  it('offers nothing until the database supports it', () => {
    state.supported = false;
    const { container } = render(<PlanIntegrationCard />);
    expect(container.innerHTML).toBe('');
    cleanup();
    state.supported = true;
    render(<PlanIntegrationCard />);
    expect(screen.getAllByRole('switch')).toHaveLength(3);
  });

  it('measures a plan habit against its due days', () => {
    const day = (back: number) => {
      const d = new Date();
      d.setDate(d.getDate() - back);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    state.logs = [{ date: day(1), completed: true }, { date: day(4), completed: true }];
    const habit = {
      id: planHabitId(U, 'gym'), user_id: U, title: 'Gym', color: '#f97316', frequency: 'Weekly', week_days: [-1],
      created_at: `${day(30)}T00:00:00`,
      plan_schedule: { [day(1)]: { due: true }, [day(2)]: { due: false }, [day(4)]: { due: true } },
    } as unknown as Habit;
    render(<HabitStatsModal habit={habit} isOpen onClose={() => {}} />);
    expect(document.body.textContent).toContain('100%');
  });
});
