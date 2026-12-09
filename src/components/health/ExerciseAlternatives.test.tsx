import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CatalogExercise } from '../../data/exerciseCatalog';
import type { Exercise } from '../../types/workout';
import { ExerciseAlternatives } from './ExerciseAlternatives';

const CATALOG: CatalogExercise[] = [
  {
    slug: 'barbell-bench-press',
    name: 'Barbell Bench Press',
    muscle_group: 'Chest',
    equipment: 'Barbell',
    increment_kg: 2.5,
    primary_muscles: ['chest'],
    secondary_muscles: ['triceps', 'shoulders'],
    instructions: ['Press the bar off your chest.'],
    image_urls: [],
    category: 'strength',
    force: 'push',
    mechanic: 'compound',
  },
  {
    slug: 'dumbbell-bench-press',
    name: 'Dumbbell Bench Press',
    muscle_group: 'Chest',
    equipment: 'Dumbbell',
    increment_kg: 2,
    primary_muscles: ['chest'],
    secondary_muscles: ['triceps', 'shoulders'],
    instructions: ['Press the dumbbells up.'],
    image_urls: [],
    category: 'strength',
    force: 'push',
    mechanic: 'compound',
  },
  {
    slug: 'cable-chest-fly',
    name: 'Cable Chest Fly',
    muscle_group: 'Chest',
    equipment: 'Cable',
    increment_kg: 2.5,
    primary_muscles: ['chest'],
    secondary_muscles: ['shoulders'],
    instructions: ['Bring the handles together.'],
    image_urls: [],
    category: 'strength',
    force: 'push',
    mechanic: 'isolation',
  },
  {
    slug: 'incline-dumbbell-press',
    name: 'Incline Dumbbell Press',
    muscle_group: 'Upper chest',
    equipment: 'Dumbbell',
    increment_kg: 2,
    primary_muscles: ['upper chest'],
    secondary_muscles: ['front shoulders', 'triceps'],
    instructions: ['Press on an incline bench.'],
    image_urls: [],
    category: 'strength',
    force: 'push',
    mechanic: 'compound',
  },
  {
    slug: 'low-to-high-cable-fly',
    name: 'Low-to-High Cable Fly',
    muscle_group: 'Upper chest',
    equipment: 'Cable',
    increment_kg: 2.5,
    primary_muscles: ['upper chest'],
    secondary_muscles: ['front shoulders'],
    instructions: ['Sweep handles upward.'],
    image_urls: [],
    category: 'strength',
    force: 'push',
    mechanic: 'isolation',
  },
  {
    slug: 'pull-up',
    name: 'Pull-Up',
    muscle_group: 'Back',
    equipment: 'Bodyweight',
    increment_kg: 2.5,
    primary_muscles: ['lats'],
    secondary_muscles: ['biceps'],
    instructions: ['Pull your chin over the bar.'],
    image_urls: [],
    category: 'strength',
    force: 'pull',
    mechanic: 'compound',
  },
];

const ensureMutateAsync = vi.fn();

vi.mock('../../hooks/useExerciseDb', () => ({
  useExerciseDb: () => ({ data: CATALOG, error: false }),
}));

vi.mock('../../hooks/useWorkouts', () => ({
  useEnsureExercise: () => ({ mutateAsync: ensureMutateAsync }),
}));

vi.mock('../../lib/offlineSync', () => ({
  isOnline: () => true,
}));

describe('ExerciseAlternatives', () => {
  afterEach(() => {
    ensureMutateAsync.mockClear();
  });

  it('defaults to exact area (Mid chest) and allows switching to All Chest', async () => {
    const target: Exercise = {
      id: 'ex-bench',
      name: 'Barbell Bench Press',
      muscle_group: 'Chest',
      increment_kg: 2.5,
      primary_muscles: ['chest'],
      secondary_muscles: ['triceps', 'shoulders'],
    };
    const libraryExercise: Exercise = {
      id: 'lib-db-bench',
      name: 'Dumbbell Bench Press',
      muscle_group: 'Chest',
      increment_kg: 2,
      primary_muscles: ['chest'],
      secondary_muscles: ['triceps', 'shoulders'],
    };
    const onPick = vi.fn();
    const onClose = vi.fn();

    render(
      <ExerciseAlternatives
        target={target}
        library={[target, libraryExercise]}
        excludeIds={['ex-bench']}
        modes={['day', 'plan']}
        onPick={onPick}
        onClose={onClose}
      />
    );

    const dbBenchBtn = screen.getByRole('button', { name: /Dumbbell Bench Press/i });
    const flyBtn = screen.getByRole('button', { name: /Cable Chest Fly/i });
    expect(dbBenchBtn).toBeTruthy();
    expect(flyBtn).toBeTruthy();
    // Upper-chest exercises are excluded in default exact-area view
    expect(screen.queryByRole('button', { name: /Incline Dumbbell Press/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Pull-Up/i })).toBeNull();
    expect(dbBenchBtn.compareDocumentPosition(flyBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(dbBenchBtn);
    fireEvent.click(screen.getByRole('button', { name: 'Just this day' }));

    await waitFor(() => expect(onPick).toHaveBeenCalledWith('lib-db-bench', 'day'));
    expect(ensureMutateAsync).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('shows only upper-chest exercises by default when swapping an upper-chest exercise, with toggle to All Chest', () => {
    const target: Exercise = {
      id: 'ex-incline',
      name: 'Incline Dumbbell Press',
      muscle_group: 'Upper chest',
      increment_kg: 2,
      primary_muscles: ['upper chest'],
      secondary_muscles: ['front shoulders', 'triceps'],
    };

    render(
      <ExerciseAlternatives
        target={target}
        library={[target]}
        excludeIds={['ex-incline']}
        modes={['day', 'plan']}
        onPick={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: /Low-to-High Cable Fly/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Barbell Bench Press/i })).toBeNull();

    fireEvent.click(screen.getByRole('radio', { name: /All Chest/i }));
    expect(screen.getByRole('button', { name: /Barbell Bench Press/i })).toBeTruthy();
  });
});
