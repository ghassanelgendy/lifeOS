import { fireEvent, render, screen } from '@testing-library/react';
import { format, subDays } from 'date-fns';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useUIStore } from '../../stores/useUIStore';
import type { TrainingPlan } from '../../types/bioPlan';
import { PlanView } from './PlanView';
import { TodayView } from './TodayView';

const requestPlanSyncMock = vi.fn();
const saveOverrideMock = vi.fn();
const clearOverrideMock = vi.fn();
const useDayLogsMock = vi.fn();

vi.mock('../../lib/planSync', () => ({
  requestPlanSync: (...args: unknown[]) => requestPlanSyncMock(...args),
}));

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' } }),
}));

vi.mock('../../hooks/useBioPlan', () => ({
  useDayOverrides: () => ({ data: [], isError: false }),
  useSaveOverride: () => ({ mutate: saveOverrideMock, isPending: false, isError: false }),
  useClearOverride: () => ({ mutate: clearOverrideMock, isPending: false, isError: false }),
  useSavePlan: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useSavePlanDay: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
}));

vi.mock('../../hooks/useDayMeals', () => ({
  useDayMeals: () => ({ data: { rows: [] }, isError: false }),
  useResetDayMeal: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
}));

vi.mock('../../hooks/useFood', () => ({
  useMealLogs: () => ({ data: [], isError: false }),
  useToggleMeal: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
}));

vi.mock('../../hooks/useWorkouts', () => ({
  useDayLogs: (...args: unknown[]) => useDayLogsMock(...args),
}));

vi.mock('../../hooks/usePlanDay', () => ({
  usePlanDay: () => ({
    ready: true,
    failed: false,
    anchor: () => null,
    done: () => false,
    mark: vi.fn(),
    mirrorMeals: vi.fn(),
  }),
}));

vi.mock('./WorkoutSection', () => ({ WorkoutSection: () => null }));
vi.mock('./PlanIntegrationCard', () => ({ PlanIntegrationCard: () => null }));

const makePlan = (restAllWeek = false): TrainingPlan => ({
  id: 'plan-1',
  fasting_weekdays: [],
  fast_white_days: false,
  hijri_offset: 0,
  gym_time_normal: '18:00:00',
  gym_time_fasting: '21:00:00',
  target_kcal: 2200,
  target_protein_g: 160,
  target_carbs_g: 220,
  target_fat_g: 70,
  plan_days: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    id: `day-${weekday}`,
    plan_id: 'plan-1',
    weekday,
    workout_type: restAllWeek ? null : weekday % 2 === 0 ? 'Push' : 'Pull',
    gym_time: null,
  })),
  plan_meals: [],
});

describe('schedule reset and OverrideForm off-day regressions', () => {
  const today = new Date();
  const todayIso = format(today, 'yyyy-MM-dd');
  const pastSkip = format(subDays(today, 12), 'yyyy-MM-dd');
  const pastOff = format(subDays(today, 10), 'yyyy-MM-dd');

  beforeEach(() => {
    requestPlanSyncMock.mockClear();
    saveOverrideMock.mockClear();
    clearOverrideMock.mockClear();
    useDayLogsMock.mockReturnValue({ data: [], isLoading: false, isError: false });
    useUIStore.setState({
      language: 'en',
      privacyMode: false,
      skippedWorkoutDays: [],
      offWorkoutDays: [],
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('Reset schedule and Undo in TodayView and PlanView clear/restore lists without queueing past plan-sync edits', () => {
    useUIStore.setState({
      skippedWorkoutDays: [pastSkip],
      offWorkoutDays: [pastOff],
    });

    const { unmount } = render(<TodayView plan={makePlan()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reset schedule' }));

    expect(useUIStore.getState().skippedWorkoutDays).toEqual([]);
    expect(useUIStore.getState().offWorkoutDays).toEqual([]);
    expect(requestPlanSyncMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(useUIStore.getState().skippedWorkoutDays).toEqual([pastSkip]);
    expect(useUIStore.getState().offWorkoutDays).toEqual([pastOff]);
    expect(requestPlanSyncMock).not.toHaveBeenCalled();
    unmount();

    render(<PlanView plan={makePlan()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reset schedule' }));

    expect(useUIStore.getState().skippedWorkoutDays).toEqual([]);
    expect(useUIStore.getState().offWorkoutDays).toEqual([]);
    expect(requestPlanSyncMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(useUIStore.getState().skippedWorkoutDays).toEqual([pastSkip]);
    expect(useUIStore.getState().offWorkoutDays).toEqual([pastOff]);
    expect(requestPlanSyncMock).not.toHaveBeenCalled();
  });

  it('keeps an existing off day and its shift toggle when editing Fasting while logs are loading or plan changed', () => {
    // Simulate day logs still loading AND weekly plan changed to all rest days (both previously hid the toggle)
    useDayLogsMock.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    useUIStore.setState({ offWorkoutDays: [todayIso] });

    render(<TodayView plan={makePlan(true)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Change this day' }));

    const shiftSwitch = screen.getByRole('switch', { name: 'Shift following days forward' });
    expect(shiftSwitch).toHaveAttribute('aria-checked', 'true');

    // Edit only Fasting and save
    fireEvent.click(screen.getByRole('radio', { name: 'Fasting' }));
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    // Off day must remain intact, and workout_type must stay null (not forced '' rest override)
    expect(useUIStore.getState().offWorkoutDays).toEqual([todayIso]);
    expect(saveOverrideMock).toHaveBeenCalledWith(
      { date: todayIso, fasting: true, workout_type: null, gym_time: null },
      expect.any(Object),
    );
    expect(requestPlanSyncMock).not.toHaveBeenCalledWith('u1', { kind: 'off', date: todayIso });
  });

  it('keeps an existing off day when editing Fasting on a date older than 7 days or with logged sets', () => {
    useDayLogsMock.mockReturnValue({
      data: [{ exercise_id: 'ex-1', plan_exercise_id: 'slot-1' }],
      isLoading: false,
      isError: false,
    });
    useUIStore.setState({ offWorkoutDays: [todayIso] });

    render(<TodayView plan={makePlan()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Change this day' }));

    const shiftSwitch = screen.getByRole('switch', { name: 'Shift following days forward' });
    expect(shiftSwitch).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(screen.getByRole('radio', { name: 'Fasting' }));
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    expect(useUIStore.getState().offWorkoutDays).toEqual([todayIso]);
    expect(saveOverrideMock).toHaveBeenCalledWith(
      { date: todayIso, fasting: true, workout_type: null, gym_time: null },
      expect.any(Object),
    );
  });

  it('removes an existing off day when the user turns off the shift toggle or chooses a workout', () => {
    useUIStore.setState({ offWorkoutDays: [todayIso] });
    const { unmount } = render(<TodayView plan={makePlan()} />);

    // Case 1: explicitly turn shift toggle off
    fireEvent.click(screen.getByRole('button', { name: 'Change this day' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Shift following days forward' }));
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    expect(useUIStore.getState().offWorkoutDays).toEqual([]);
    expect(requestPlanSyncMock).toHaveBeenCalledWith('u1', { kind: 'off', date: todayIso });
    unmount();

    // Case 2: explicitly choose a workout
    requestPlanSyncMock.mockClear();
    useUIStore.setState({ offWorkoutDays: [todayIso] });
    render(<TodayView plan={makePlan()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Change this day' }));
    fireEvent.change(screen.getByLabelText('Workout'), { target: { value: 'Push' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    expect(useUIStore.getState().offWorkoutDays).toEqual([]);
    expect(requestPlanSyncMock).toHaveBeenCalledWith('u1', { kind: 'off', date: todayIso });
  });

  it('shows a single shift button (Take off day) alongside Change this day in one symmetric row on Today', () => {
    render(<TodayView plan={makePlan()} />);

    const takeOffBtn = screen.getByRole('button', { name: 'Take off day' });
    const changeBtn = screen.getByRole('button', { name: 'Change this day' });
    expect(screen.queryByRole('button', { name: 'Not going today' })).toBeNull();
    expect(takeOffBtn.parentElement).toBe(changeBtn.parentElement);
    expect(takeOffBtn.parentElement?.className).toContain('grid');
    expect(takeOffBtn.parentElement?.className).toContain('grid-flow-col');

    fireEvent.click(takeOffBtn);
    expect(useUIStore.getState().offWorkoutDays).toEqual([todayIso]);
    expect(screen.getByRole('button', { name: 'Undo off day' })).toBeTruthy();
    expect(requestPlanSyncMock).toHaveBeenCalledWith('u1', { kind: 'off', date: todayIso });
  });
});
