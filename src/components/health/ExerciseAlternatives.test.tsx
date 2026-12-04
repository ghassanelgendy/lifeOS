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

  it('renders ranked chest alternatives and calls onPick with the library id on "Just this day"', async () => {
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
    expect(screen.queryByRole('button', { name: /Pull-Up/i })).toBeNull();
    expect(dbBenchBtn.compareDocumentPosition(flyBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(dbBenchBtn);
    fireEvent.click(screen.getByRole('button', { name: 'Just this day' }));

    await waitFor(() => expect(onPick).toHaveBeenCalledWith('lib-db-bench', 'day'));
    expect(ensureMutateAsync).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
