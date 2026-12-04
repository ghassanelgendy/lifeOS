export type DayKind = 'fasting' | 'normal';

export interface PlanDay {
  id: string;
  plan_id: string;
  /** 0 = Sunday ... 6 = Saturday */
  weekday: number;
  /** null = rest day */
  workout_type: string | null;
  gym_time: string | null;
}

export interface PlanMeal {
  id: string;
  plan_id: string;
  day_kind: DayKind;
  sort_order: number;
  time_label: string;
  items: string;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  image_url?: string | null;
  /** Swaps and reminders */
  note?: string | null;
  /** Present when the meal is built from foods */
  meal_items?: MealItem[];
}

/** Macros are for `per_amount` of `unit` */
export interface Food {
  id: string;
  name: string;
  per_amount: number;
  unit: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  image_url?: string | null;
  image_credit?: string | null;
}

export interface MealItem {
  food_id: string;
  amount: number;
  food: Food;
}

export interface TrainingPlan {
  id: string;
  fasting_weekdays: number[];
  fast_white_days: boolean;
  hijri_offset: number;
  gym_time_normal: string;
  gym_time_fasting: string;
  target_kcal: number | null;
  target_protein_g: number | null;
  target_carbs_g: number | null;
  target_fat_g: number | null;
  plan_days: PlanDay[];
  plan_meals: PlanMeal[];
}

export interface DayOverride {
  id: string;
  /** yyyy-MM-dd */
  date: string;
  /** null = follow the plan */
  fasting: boolean | null;
  /** null = follow the plan, '' = rest */
  workout_type: string | null;
  gym_time: string | null;
}

export interface DayMeal {
  id: string;
  /** yyyy-MM-dd */
  date: string;
  meal_id: string;
  source: 'swap' | 'snapshot';
  items: string;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  foods: MealItem[];
}
