import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { format } from 'date-fns';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FOOD_POOL } from '../../data/foodDb';
import { MEAL_TEMPLATES } from '../../data/mealTemplates';
import { generateAllMeals, swapOptions, toPoolPortion } from '../../lib/mealGen';
import { portionMacros } from '../../lib/nutrition';
import { useMealPrefsStore } from '../../stores/useMealPrefsStore';
import { useUIStore } from '../../stores/useUIStore';
import type { PlanMeal } from '../../types/bioPlan';
import { MealSwapModal } from './MealSwapModal';

const mockUseDayMeals = vi.fn();
const mockUseMealLogs = vi.fn();
const saveDayMutateAsync = vi.fn();
const replacePlanMutateAsync = vi.fn();

vi.mock('../../hooks/useDayMeals', () => ({
  useDayMeals: (...args: unknown[]) => mockUseDayMeals(...args),
  useSaveDayMeal: () => ({ mutateAsync: saveDayMutateAsync, isPending: false }),
  useReplacePlanMeal: () => ({ mutateAsync: replacePlanMutateAsync, isPending: false }),
}));

vi.mock('../../hooks/useFood', () => ({
  useMealLogs: (...args: unknown[]) => mockUseMealLogs(...args),
  useFoods: () => ({ data: [] }),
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
    mockUseMealLogs.mockReturnValue({ data: [] });
    saveDayMutateAsync.mockResolvedValue(undefined);
    replacePlanMutateAsync.mockResolvedValue(undefined);
    useMealPrefsStore.setState({ byUser: {} });
  });

  afterEach(() => {
    mockUseDayMeals.mockReset();
    mockUseMealLogs.mockReset();
    saveDayMutateAsync.mockReset();
    replacePlanMutateAsync.mockReset();
  });

  it('shows meal options for a meal with kcal 600', () => {
    const expected = generateAllMeals(
      { kcal: 600, protein_g: 45, carbs_g: 60, fat_g: 15 },
      'main',
      MEAL_TEMPLATES,
      FOOD_POOL,
      [],
      1,
    );
    expect(expected.length).toBeGreaterThanOrEqual(20);

    render(<MealSwapModal meal={baseMeal} date="2026-05-01" onClose={vi.fn()} />);

    expect(screen.getByText('Swap Lunch')).toBeTruthy();
    expect(screen.getByText(expected[0].name)).toBeTruthy();
    expect(screen.getAllByText(/Difference:/).length).toBe(12);
    expect(screen.getByText(`${expected.length} alternatives`)).toBeTruthy();
  });

  it('disables both apply buttons and shows the database message when available is false', () => {
    mockUseDayMeals.mockReturnValue({
      data: { available: false, rows: [] },
      isError: false,
    });
    const expected = generateAllMeals(
      { kcal: 600, protein_g: 45, carbs_g: 60, fat_g: 15 },
      'main',
      MEAL_TEMPLATES,
      FOOD_POOL,
      [],
      1,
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
    const expected = generateAllMeals(
      { kcal: 600, protein_g: 45, carbs_g: 60, fat_g: 15 },
      'main',
      MEAL_TEMPLATES,
      FOOD_POOL,
      [],
      1,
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

  it('shows the ticked-today caption next to "Change the plan" when today is ticked', () => {
    mockUseMealLogs.mockReturnValue({ data: ['meal-1'] });
    const today = format(new Date(), 'yyyy-MM-dd');
    const expected = generateAllMeals(
      { kcal: 600, protein_g: 45, carbs_g: 60, fat_g: 15 },
      'main',
      MEAL_TEMPLATES,
      FOOD_POOL,
      [],
      1,
    );

    render(<MealSwapModal meal={baseMeal} date={today} onClose={vi.fn()} />);
    fireEvent.click(screen.getByText(expected[0].name));
    expect(screen.getByText('Today was already ticked and keeps the old meal')).toBeTruthy();
  });

  it('uses targetMeal for New meal generation instead of a drifted meal', () => {
    const driftedMeal: PlanMeal = {
      ...baseMeal,
      kcal: 300,
      protein_g: 20,
      carbs_g: 30,
      fat_g: 10,
    };
    const expected = generateAllMeals(
      { kcal: 600, protein_g: 45, carbs_g: 60, fat_g: 15 },
      'main',
      MEAL_TEMPLATES,
      FOOD_POOL,
      [],
      1,
    );

    render(
      <MealSwapModal
        meal={driftedMeal}
        targetMeal={baseMeal}
        date="2026-05-01"
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText(expected[0].name)).toBeTruthy();
  });

  it('warns in Swap a food when the meal or chosen replacement still contains an excluded allergen', () => {
    useMealPrefsStore.setState({ byUser: { 'user-1': ['egg', 'gluten'] } });
    const eggItem = {
      food_id: 'f-egg',
      amount: 100,
      food: {
        id: 'f-egg',
        name: 'Egg, hard-boiled',
        per_amount: 100,
        unit: 'g',
        kcal: 155,
        protein_g: 12.6,
        carbs_g: 1.12,
        fat_g: 10.6,
        image_url: null,
      },
    };
    const pitaItem = {
      food_id: 'f-pita',
      amount: 100,
      food: {
        id: 'f-pita',
        name: 'White pita bread',
        per_amount: 100,
        unit: 'g',
        kcal: 275,
        protein_g: 9.1,
        carbs_g: 55.7,
        fat_g: 1.2,
        image_url: null,
      },
    };
    const mealWithAllergens: PlanMeal = {
      ...baseMeal,
      meal_items: [eggItem, pitaItem],
    };

    const eggPoolPortion = toPoolPortion(eggItem, FOOD_POOL)!;
    const alts = swapOptions(
      eggPoolPortion,
      FOOD_POOL,
      ['egg', 'gluten'],
      ['usda-egg-boiled', 'usda-pita-white'],
      10,
      portionMacros([eggItem]),
      'main',
    );
    expect(alts.length).toBeGreaterThan(0);

    render(<MealSwapModal meal={mealWithAllergens} date="2026-05-01" onClose={vi.fn()} />);

    fireEvent.click(screen.getByText('Swap a food'));
    expect(screen.getAllByText('This meal still contains a food you left out')).toHaveLength(1);

    fireEvent.click(screen.getByText('100 g Egg, hard-boiled'));
    fireEvent.click(
      screen.getByText(`${alts[0].amount} ${alts[0].food.unit} ${alts[0].food.name}`),
    );
    expect(screen.getAllByText('This meal still contains a food you left out')).toHaveLength(2);
  });

  it('blurs foods and numbers in privacy mode', () => {
    useUIStore.setState({ privacyMode: true });
    render(<MealSwapModal meal={baseMeal} date="2026-05-01" onClose={vi.fn()} />);
    expect(screen.getAllByText(/Difference:/)[0].closest('.blur-sm')).toBeTruthy();
    useUIStore.setState({ privacyMode: false });
  });

  it('judges an unknown food by its name and says it cannot check it', () => {
    useMealPrefsStore.setState({ byUser: { 'user-1': ['dairy'] } });
    const food = { id: 'f', name: 'Grandma cheese pie', unit: 'g', per_amount: 100, kcal: 300, protein_g: 9, carbs_g: 30, fat_g: 15 };
    const meal = { ...baseMeal, meal_items: [{ food_id: 'f', amount: 100, food }] };
    render(<MealSwapModal meal={meal} date="2026-05-01" onClose={vi.fn()} />);
    fireEvent.click(screen.getByText('Swap a food'));
    expect(screen.getByText('This meal still contains a food you left out')).toBeTruthy();
    expect(screen.getByRole('note').textContent).toContain('Grandma cheese pie');
  });

  it('filters meals by search and category and loads more options on click', () => {
    render(<MealSwapModal meal={baseMeal} date="2026-05-01" onClose={vi.fn()} />);

    expect(screen.getAllByText(/Difference:/).length).toBe(12);
    fireEvent.click(screen.getByRole('button', { name: 'More options' }));
    expect(screen.getAllByText(/Difference:/).length).toBe(24);

    fireEvent.click(screen.getByRole('button', { name: /^Seafood/i }));
    const search = screen.getByLabelText('Search meals or ingredients');
    fireEvent.change(search, { target: { value: 'Salmon' } });
    expect(screen.getAllByText(/Salmon/i).length).toBeGreaterThan(0);
  });
});
