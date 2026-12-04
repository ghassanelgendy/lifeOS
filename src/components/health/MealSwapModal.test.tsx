import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FOOD_POOL } from '../../data/foodDb';
import { MEAL_TEMPLATES } from '../../data/mealTemplates';
import { generateMeals } from '../../lib/mealGen';
import { useMealPrefsStore } from '../../stores/useMealPrefsStore';
import type { PlanMeal } from '../../types/bioPlan';
import { MealSwapModal } from './MealSwapModal';

const mockUseDayMeals = vi.fn();
const saveDayMutateAsync = vi.fn();
const replacePlanMutateAsync = vi.fn();

vi.mock('../../hooks/useDayMeals', () => ({
  useDayMeals: (...args: unknown[]) => mockUseDayMeals(...args),
  useSaveDayMeal: () => ({ mutateAsync: saveDayMutateAsync, isPending: false }),
  useReplacePlanMeal: () => ({ mutateAsync: replacePlanMutateAsync, isPending: false }),
}));

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

vi.mock('../../lib/offlineSync', () => ({
  isOnline: () => true,
}));

const baseMeal: PlanMeal = {
  id: 'meal-1',
  plan_id: 'plan-1',
  day_kind: 'normal',
  sort_order: 1,
  time_label: 'Lunch',
  items: 'Grilled chicken and rice',
  kcal: 600,
  protein_g: 45,
  carbs_g: 60,
  fat_g: 15,
};

describe('MealSwapModal', () => {
  beforeEach(() => {
    mockUseDayMeals.mockReturnValue({
      data: { available: true, rows: [] },
      isError: false,
    });
    saveDayMutateAsync.mockResolvedValue(undefined);
    replacePlanMutateAsync.mockResolvedValue(undefined);
    useMealPrefsStore.setState({ byUser: {} });
  });

  afterEach(() => {
    mockUseDayMeals.mockReset();
    saveDayMutateAsync.mockReset();
    replacePlanMutateAsync.mockReset();
  });

  it('shows meal options for a meal with kcal 600', () => {
    const expected = generateMeals(
      { kcal: 600, protein_g: 45, carbs_g: 60, fat_g: 15 },
      'main',
      MEAL_TEMPLATES,
      FOOD_POOL,
      [],
      1,
      6,
      [],
    );
    expect(expected.length).toBeGreaterThan(0);

    render(<MealSwapModal meal={baseMeal} date="2026-05-01" onClose={vi.fn()} />);

    expect(screen.getByText('Swap Lunch')).toBeTruthy();
    expect(screen.getByText(expected[0].name)).toBeTruthy();
    expect(screen.getAllByText(/Difference:/).length).toBe(expected.length);
  });

  it('disables both apply buttons and shows the database message when available is false', () => {
    mockUseDayMeals.mockReturnValue({
      data: { available: false, rows: [] },
      isError: false,
    });
    const expected = generateMeals(
      { kcal: 600, protein_g: 45, carbs_g: 60, fat_g: 15 },
      'main',
      MEAL_TEMPLATES,
      FOOD_POOL,
      [],
      1,
      6,
      [],
    );

    render(<MealSwapModal meal={baseMeal} date="2026-05-01" onClose={vi.fn()} />);

    expect(screen.getByText('Swapping needs a database update')).toBeTruthy();

    fireEvent.click(screen.getByText(expected[0].name));

    const justThisDay = screen.getByRole('button', { name: 'Just this day' }) as HTMLButtonElement;
    const changePlan = screen.getByRole('button', { name: 'Change the plan' }) as HTMLButtonElement;
    expect(justThisDay.disabled).toBe(true);
    expect(changePlan.disabled).toBe(true);
  });

  it('calls the save mutation with portions when choosing an option and clicking "Just this day"', async () => {
    const expected = generateMeals(
      { kcal: 600, protein_g: 45, carbs_g: 60, fat_g: 15 },
      'main',
      MEAL_TEMPLATES,
      FOOD_POOL,
      [],
      1,
      6,
      [],
    );
    const onClose = vi.fn();

    render(<MealSwapModal meal={baseMeal} date="2026-05-01" onClose={onClose} />);

    fireEvent.click(screen.getByText(expected[0].name));
    fireEvent.click(screen.getByRole('button', { name: 'Just this day' }));

    await waitFor(() =>
      expect(saveDayMutateAsync).toHaveBeenCalledWith({
        date: '2026-05-01',
        meal_id: 'meal-1',
        portions: expected[0].portions,
      }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the "Calorie target" input when a meal has no kcal', () => {
    const noKcalMeal: PlanMeal = {
      ...baseMeal,
      kcal: null,
      protein_g: null,
      carbs_g: null,
      fat_g: null,
    };

    render(<MealSwapModal meal={noKcalMeal} date="2026-05-01" onClose={vi.fn()} />);

    const input = screen.getByLabelText('Calorie target') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'More options' })).toBeNull();

    fireEvent.change(input, { target: { value: '600' } });
    expect(screen.getByRole('button', { name: 'More options' })).toBeTruthy();
  });
});
