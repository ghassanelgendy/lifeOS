import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUIStore } from '../../stores/useUIStore';
import { useWarmupStore } from '../../stores/useWarmupStore';
import { WorkoutSection } from './WorkoutSection';

const saveSetsMock = vi.fn();
const useSetLogsMock = vi.fn();
const useExerciseStatsMock = vi.fn();

const defaultStats = {
  'ex-bench': {
    max: { weight_kg: 100, reps: 6, date: '2025-02-14' },
    last: [
      { date: '2025-05-01', exercise_id: 'ex-bench', plan_exercise_id: 'slot-1', set_number: 1, reps: 10, weight_kg: 80 },
      { date: '2025-05-01', exercise_id: 'ex-bench', plan_exercise_id: 'slot-1', set_number: 2, reps: 10, weight_kg: 80 },
    ],
  },
};

vi.mock('../../hooks/useWorkouts', () => ({
  useExercises: () => ({
    data: [
      {
        id: 'ex-bench',
        name: 'Machine Bench Press',
        muscle_group: 'Chest',
        increment_kg: 5,
        primary_muscles: ['chest'],
        secondary_muscles: ['shoulders', 'triceps'],
        image_urls: [],
        instructions: [],
      },
      {
        id: 'ex-db-bench',
        name: 'Dumbbell Bench Press',
        muscle_group: 'Chest',
        increment_kg: 2,
        primary_muscles: ['chest'],
        secondary_muscles: ['shoulders', 'triceps'],
        image_urls: [],
        instructions: [],
      },
      {
        id: 'ex-squat',
        name: 'Barbell Squat',
        muscle_group: 'Quadriceps',
        increment_kg: 2.5,
        primary_muscles: ['quadriceps'],
        secondary_muscles: ['glutes'],
        image_urls: [],
        instructions: [],
      },
    ],
    isError: false,
  }),
  usePlanExercises: () => ({
    data: [
      {
        id: 'slot-1',
        plan_id: 'p1',
        workout: 'Push',
        exercise_id: 'ex-bench',
        sort_order: 1,
        sets: 3,
        rep_min: 8,
        rep_max: 12,
        rest_seconds: 90,
      },
    ],
    isError: false,
  }),
  useDayLogs: () => ({ data: [], isError: false }),
  // 180-day window is empty by default to prove all-time stats come from useExerciseStats
  useSetLogs: () => useSetLogsMock(),
  useExerciseStats: () => useExerciseStatsMock(),
  useSaveSets: () => ({ mutate: saveSetsMock, isPending: false, isError: false }),
  useSaveSlot: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock('../../hooks/useExerciseDb', () => ({
  useExerciseDb: () => ({
    data: [
      {
        slug: 'Dynamic_Chest_Stretch',
        name: 'Dynamic Chest Stretch',
        muscle_group: 'Chest',
        equipment: 'Bodyweight',
        increment_kg: 2.5,
        primary_muscles: ['chest'],
        secondary_muscles: [],
        instructions: ['Swing arms gently across chest.'],
        image_urls: [],
        category: 'stretching',
      },
      {
        slug: 'Arm_Circles',
        name: 'Arm Circles',
        muscle_group: 'Shoulders',
        equipment: 'Bodyweight',
        increment_kg: 2.5,
        primary_muscles: ['shoulders'],
        secondary_muscles: [],
        instructions: ['Circle arms slowly.'],
        image_urls: [],
        category: 'stretching',
      },
    ],
    error: false,
  }),
}));

describe('WorkoutSection', () => {
  beforeEach(() => {
    saveSetsMock.mockClear();
    useSetLogsMock.mockReturnValue({ data: [], isError: false });
    useExerciseStatsMock.mockReturnValue({ data: defaultStats, isError: false });
    useUIStore.setState({ privacyMode: false });
    useWarmupStore.setState({
      dismissedBlocks: {},
      checkedBlockItems: {},
      dismissedSets: {},
      checkedSets: {},
    });
  });

  it('shows all-time max and last session (with year across years) from beyond 180 days, plus a dismissable warm-up block', () => {
    render(<WorkoutSection workout="Push" date="2026-12-07" canLog />);

    expect(screen.getByText(/100 kg x 6 \(14 Feb 2025\)/)).toBeInTheDocument();
    expect(screen.getByText(/Last, 1 May 2025: 80 kg x 10, 10/)).toBeInTheDocument();
    expect(screen.getByText('Suggested warm-up')).toBeInTheDocument();
    expect(screen.getByText('Dynamic Chest Stretch')).toBeInTheDocument();

    // Dismiss and restore warm-up block
    fireEvent.click(screen.getByText('Dismiss'));
    expect(screen.queryByText('Suggested warm-up')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Show warm-up'));
    expect(screen.getByText('Suggested warm-up')).toBeInTheDocument();
  });

  it('hides all-time max while stats are pending or failed and hydrates untouched LogForm weights on arrival', () => {
    useSetLogsMock.mockReturnValue({
      data: [{ date: '2026-11-01', exercise_id: 'ex-bench', plan_exercise_id: 'slot-1', set_number: 1, reps: 8, weight_kg: 60 }],
      isError: false,
    });
    useExerciseStatsMock.mockReturnValue({ data: undefined, isError: false });
    const { rerender } = render(<WorkoutSection workout="Push" date="2026-12-07" canLog />);

    // Must not show 180-day fallback as Max / All-time max while stats are pending
    expect(screen.queryByText(/Max:/)).not.toBeInTheDocument();

    // Open LogForm before stats arrive when there are no 180-day logs
    useSetLogsMock.mockReturnValue({ data: [], isError: false });
    rerender(<WorkoutSection workout="Push" date="2026-12-07" canLog />);
    fireEvent.click(screen.getByText('Machine Bench Press'));
    expect(screen.queryByText(/All-time max:/)).not.toBeInTheDocument();

    const w1 = screen.getByLabelText('Set 1 weight (kg)') as HTMLInputElement;
    const w2 = screen.getByLabelText('Set 2 weight (kg)') as HTMLInputElement;
    expect(w1.value).toBe('');
    expect(w2.value).toBe('');

    // Type a custom weight in Set 1 before stats arrive
    fireEvent.change(w1, { target: { value: '75' } });

    // Stats arrive with 3 sets at 80 kg x 12 -> suggestion is 85 kg
    useExerciseStatsMock.mockReturnValue({
      data: {
        'ex-bench': {
          max: { weight_kg: 100, reps: 6, date: '2025-02-14' },
          last: [
            { date: '2025-05-01', exercise_id: 'ex-bench', plan_exercise_id: 'slot-1', set_number: 1, reps: 12, weight_kg: 80 },
            { date: '2025-05-01', exercise_id: 'ex-bench', plan_exercise_id: 'slot-1', set_number: 2, reps: 12, weight_kg: 80 },
            { date: '2025-05-01', exercise_id: 'ex-bench', plan_exercise_id: 'slot-1', set_number: 3, reps: 12, weight_kg: 80 },
          ],
        },
      },
      isError: false,
    });
    rerender(<WorkoutSection workout="Push" date="2026-12-07" canLog />);

    // Typed weight is preserved; untouched empty inputs receive the arrived suggestion
    expect((screen.getByLabelText('Set 1 weight (kg)') as HTMLInputElement).value).toBe('75');
    expect((screen.getByLabelText('Set 2 weight (kg)') as HTMLInputElement).value).toBe('85');
    expect((screen.getByLabelText('Set 3 weight (kg)') as HTMLInputElement).value).toBe('85');
  });

  it('respects privacy mode on LogForm stats and warm-up sets', () => {
    useUIStore.setState({ privacyMode: true });
    render(<WorkoutSection workout="Push" date="2026-12-07" canLog />);
    fireEvent.click(screen.getByText('Machine Bench Press'));

    expect(screen.getByText(/All-time max:/).parentElement?.className).toContain('blur-sm');
    expect(screen.getByText('50% · 40 kg x 8').className).toContain('blur-sm');
  });

  it('shows all-time max, last sets, and dismissable percentage warm-up sets in LogForm without saving warm-up sets', () => {
    render(<WorkoutSection workout="Push" date="2026-12-07" canLog />);

    fireEvent.click(screen.getByText('Machine Bench Press'));

    expect(screen.getByText(/All-time max:/)).toBeInTheDocument();
    expect(screen.getByText('Warm-up sets')).toBeInTheDocument();
    // Working weight is 80 kg, increment 5 kg -> 50% (40 kg x 8), 70% (55 kg x 5), 85% (70 kg x 3)
    expect(screen.getByText('50% · 40 kg x 8')).toBeInTheDocument();
    expect(screen.getByText('70% · 55 kg x 5')).toBeInTheDocument();
    expect(screen.getByText('85% · 70 kg x 3')).toBeInTheDocument();

    // Tick a warm-up set, enter one working set, and save
    fireEvent.click(screen.getByText('50% · 40 kg x 8'));
    const reps1 = screen.getByLabelText('Set 1 reps');
    fireEvent.change(reps1, { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    expect(saveSetsMock).toHaveBeenCalledTimes(1);
    const [payload] = saveSetsMock.mock.calls[0];
    expect(payload.sets).toEqual([{ reps: 12, weight_kg: 80 }]);
  });

  it('filters inline swap dropdown to same-muscle exercises and labels alternatives button by area', () => {
    render(<WorkoutSection workout="Push" date="2026-12-07" canLog />);
    fireEvent.click(screen.getByText('Machine Bench Press'));

    const select = screen.getByLabelText('Exercise (swap for this day)') as HTMLSelectElement;
    const optionTexts = Array.from(select.options).map((o) => o.text);
    expect(optionTexts).toContain('Dumbbell Bench Press');
    expect(optionTexts).not.toContain('Barbell Squat');
    expect(screen.getByRole('button', { name: 'Find Mid chest alternatives' })).toBeInTheDocument();
  });
});
