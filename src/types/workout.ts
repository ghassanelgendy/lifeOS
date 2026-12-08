export interface Exercise {
  id: string;
  name: string;
  muscle_group: string | null;
  increment_kg: number;
  image_urls?: string[];
  instructions?: string[];
  primary_muscles?: string[];
  secondary_muscles?: string[];
}

export interface PlanExercise {
  id: string;
  plan_id: string;
  /** Matches a plan day's workout name */
  workout: string;
  exercise_id: string;
  sort_order: number;
  sets: number;
  rep_min: number;
  rep_max: number;
  rest_seconds: number;
  /** Reps for each set in order (a pyramid); null = any reps in the range */
  rep_targets?: number[] | null;
  note?: string | null;
}

export interface SetLog {
  /** yyyy-MM-dd */
  date: string;
  exercise_id: string;
  plan_exercise_id: string | null;
  set_number: number;
  reps: number;
  weight_kg: number;
}

export interface ExerciseMax {
  weight_kg: number;
  reps: number;
  /** yyyy-MM-dd */
  date: string;
}

export interface ExerciseStats {
  max: ExerciseMax | null;
  last: SetLog[];
}

export interface WarmupSet {
  percent: number;
  weight_kg: number;
  reps: number;
}
