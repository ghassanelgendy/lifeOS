/** The lists offered by the Bio-Metrics forms. */
import type { TrainingPlan } from '../../types/bioPlan';

const WORKOUTS = [
  'Push', 'Pull', 'Legs', 'Shoulders and legs',
  'Upper', 'Lower', 'Upper A', 'Upper B', 'Lower A', 'Lower B',
  'Full body', 'Full body A', 'Full body B', 'Full body C',
  'Chest', 'Back', 'Shoulders', 'Arms',
  'Cardio', 'HIIT', 'Mobility', 'Core',
];

/** The plan's own workout names first, then common ones. */
export const workoutChoices = (plan: TrainingPlan) => {
  const own = plan.plan_days.map((d) => d.workout_type?.trim() ?? '').filter(Boolean);
  const names = [...own, ...WORKOUTS];
  return names.filter((name, i) => names.findIndex((n) => n.toLowerCase() === name.toLowerCase()) === i);
};

export const MUSCLE_GROUPS = [
  'Chest', 'Upper chest', 'Back', 'Lower back', 'Shoulders', 'Side shoulders', 'Rear shoulders', 'Traps',
  'Biceps', 'Triceps', 'Legs', 'Quadriceps', 'Hamstrings', 'Glutes', 'Inner thighs', 'Calves', 'Abs',
];

export const UNITS = ['g', 'kg', 'ml', 'l', 'serving', 'piece', 'pieces', 'loaf', 'loaves', 'tsp', 'cup'];

export const MEAL_TIMES = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Suhoor', 'Iftar', 'After gym'];
