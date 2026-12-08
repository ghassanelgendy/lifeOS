/** Ready-made programs any user can copy into their own plan. `id` is an exercise database id. */
export interface ProgramItem {
  id: string;
  sets: number;
  repMin: number;
  repMax: number;
  rest: number;
  warmup?: boolean;
  note?: string;
}

export interface WorkoutProgram {
  slug: string;
  name: string;
  summary: string;
  days: { workout: string; items: ProgramItem[] }[];
}

const warm = (id: string): ProgramItem => ({ id, sets: 2, repMin: 10, repMax: 10, rest: 30, warmup: true });
const set = (id: string, sets: number, repMin: number, repMax: number, rest = 90): ProgramItem =>
  ({ id, sets, repMin, repMax, rest });
/** A timed hold: the reps are seconds. */
const hold = (id: string, sets: number): ProgramItem =>
  ({ ...set(id, sets, 30, 60, 60), note: 'Hold. Reps are seconds.' });
/** A timed interval or steady-state bout: reps are seconds (or minutes when noted). */
const interval = (id: string, sets: number, repMin: number, repMax: number, rest: number, note: string): ProgramItem =>
  ({ ...set(id, sets, repMin, repMax, rest), note });

export const WORKOUT_PROGRAMS: WorkoutProgram[] = [
  {
    slug: 'ppl-machines',
    name: 'Push, Pull, Legs (machines and cables)',
    summary: '3 workouts. Run once or twice a week.',
    days: [
      { workout: 'Push', items: [
        warm('Scapular_Push-Up'), warm('Wall_Push-Up'), warm('Inchworm'),
        set('Machine_Bench_Press', 4, 6, 10, 120), set('Leverage_Incline_Chest_Press', 3, 8, 12), set('Butterfly', 3, 12, 15),
        set('Machine_Shoulder_Military_Press', 3, 8, 12), set('Cable_Seated_Lateral_Raise', 4, 12, 20, 60),
        set('Triceps_Pushdown_-_V-Bar_Attachment', 3, 10, 15, 60), set('Cable_Rope_Overhead_Triceps_Extension', 3, 10, 15, 60),
      ] },
      { workout: 'Pull', items: [
        warm('Scapular_Pull-Up'), warm('External_Rotation'), warm('Inchworm'),
        set('Band_Assisted_Pull-Up', 4, 6, 10, 120), set('Wide-Grip_Lat_Pulldown', 3, 8, 12), set('Lying_T-Bar_Row', 4, 8, 10, 120),
        set('Seated_Cable_Rows', 3, 10, 12), set('Reverse_Machine_Flyes', 3, 12, 15, 60), set('Leverage_Shrug', 3, 10, 15, 60),
        set('Hyperextensions_Back_Extensions', 3, 10, 15, 60), set('Machine_Preacher_Curls', 3, 10, 12, 60),
        set('Incline_Dumbbell_Curl', 3, 10, 12, 60),
      ] },
      { workout: 'Legs', items: [
        warm('Bodyweight_Walking_Lunge'), warm('Butt_Lift_Bridge'), warm('Worlds_Greatest_Stretch'),
        set('Smith_Machine_Squat', 4, 6, 10, 150), set('Leg_Press', 3, 10, 12, 120), set('Romanian_Deadlift', 3, 8, 10, 120),
        set('Leg_Extensions', 3, 12, 15, 60), set('Seated_Leg_Curl', 3, 10, 15, 60), set('Thigh_Adductor', 3, 12, 15, 60),
        set('Seated_Calf_Raise', 4, 10, 20, 60),
      ] },
    ],
  },
  {
    slug: 'upper-lower',
    name: 'Upper and Lower',
    summary: '2 workouts, 4 days a week. Free weights and cables.',
    days: [
      { workout: 'Upper', items: [
        set('Barbell_Bench_Press_-_Medium_Grip', 4, 5, 8, 150), set('Bent_Over_Barbell_Row', 4, 6, 10, 120),
        set('Dumbbell_Shoulder_Press', 3, 8, 12), set('Wide-Grip_Lat_Pulldown', 3, 8, 12),
        set('Incline_Dumbbell_Press', 3, 8, 12), set('Face_Pull', 3, 12, 15, 60),
        set('Barbell_Curl', 3, 8, 12, 60), set('Triceps_Pushdown', 3, 10, 15, 60),
      ] },
      { workout: 'Lower', items: [
        set('Barbell_Squat', 4, 5, 8, 180), set('Romanian_Deadlift', 3, 8, 10, 120), set('Split_Squat_with_Dumbbells', 3, 8, 12),
        set('Lying_Leg_Curls', 3, 10, 15, 60), set('Standing_Calf_Raises', 4, 10, 15, 60), set('Hanging_Leg_Raise', 3, 8, 15, 60),
      ] },
    ],
  },
  {
    slug: 'full-body',
    name: 'Full body',
    summary: '2 alternating workouts, 3 days a week. Good for beginners.',
    days: [
      { workout: 'Full body A', items: [
        set('Goblet_Squat', 3, 8, 12), set('Dumbbell_Bench_Press', 3, 8, 12), set('Seated_Cable_Rows', 3, 10, 12),
        set('Dumbbell_Shoulder_Press', 2, 8, 12), set('Leg_Extensions', 2, 12, 15, 60), hold('Plank', 3),
      ] },
      { workout: 'Full body B', items: [
        set('Leg_Press', 3, 10, 12), set('Wide-Grip_Lat_Pulldown', 3, 8, 12), set('Leverage_Incline_Chest_Press', 3, 8, 12),
        set('Seated_Leg_Curl', 3, 10, 15, 60), set('Side_Lateral_Raise', 3, 12, 20, 60), set('Cable_Crunch', 3, 10, 15, 60),
      ] },
    ],
  },
  {
    slug: 'strength-5x5',
    name: 'Barbell strength 5 by 5',
    summary: '2 alternating workouts. Add weight when all sets reach 5.',
    days: [
      { workout: 'Strength A', items: [
        set('Barbell_Squat', 5, 5, 5, 180), set('Barbell_Bench_Press_-_Medium_Grip', 5, 5, 5, 180),
        set('Bent_Over_Barbell_Row', 5, 5, 5, 150),
      ] },
      { workout: 'Strength B', items: [
        set('Barbell_Squat', 5, 5, 5, 180), set('Standing_Military_Press', 5, 5, 5, 180), set('Barbell_Deadlift', 1, 5, 5, 180),
      ] },
    ],
  },
  {
    slug: 'dumbbells',
    name: 'Dumbbells only',
    summary: '2 workouts for a home gym with dumbbells and a bench.',
    days: [
      { workout: 'Dumbbell upper', items: [
        set('Dumbbell_Bench_Press', 4, 8, 12), set('One-Arm_Dumbbell_Row', 4, 8, 12), set('Arnold_Dumbbell_Press', 3, 8, 12),
        set('Incline_Dumbbell_Flyes', 3, 10, 15, 60), set('Side_Lateral_Raise', 3, 12, 20, 60),
        set('Dumbbell_Bicep_Curl', 3, 10, 12, 60), set('Dumbbell_One-Arm_Triceps_Extension', 3, 10, 12, 60),
      ] },
      { workout: 'Dumbbell lower', items: [
        set('Goblet_Squat', 4, 8, 12), set('Stiff-Legged_Dumbbell_Deadlift', 4, 8, 12), set('Dumbbell_Lunges', 3, 10, 12),
        set('Single_Leg_Glute_Bridge', 3, 10, 15, 60), set('Standing_Dumbbell_Calf_Raise', 4, 12, 20, 60),
      ] },
    ],
  },
  {
    slug: 'bodyweight',
    name: 'Bodyweight at home',
    summary: 'No equipment. 2 workouts.',
    days: [
      { workout: 'Home A', items: [
        warm('Inchworm'), set('Pushups', 4, 6, 20), set('Bodyweight_Squat', 4, 12, 25), set('Butt_Lift_Bridge', 3, 12, 20, 60),
        hold('Plank', 3), set('Superman', 3, 10, 15, 60),
      ] },
      { workout: 'Home B', items: [
        warm('Worlds_Greatest_Stretch'), set('Incline_Push-Up', 3, 8, 20), set('Bodyweight_Walking_Lunge', 4, 10, 20),
        set('Bench_Dips', 3, 8, 15), set('Single_Leg_Glute_Bridge', 3, 10, 15, 60), set('Dead_Bug', 3, 8, 15, 60),
        set('Crunches', 3, 12, 25, 60),
      ] },
    ],
  },
  {
    slug: 'full-body-3day',
    name: 'Full body (3-day A/B/C)',
    summary: '3 rotating full-body sessions a week with balanced compounds and accessories.',
    days: [
      { workout: 'Full body A', items: [
        set('Barbell_Squat', 3, 6, 10, 150), set('Dumbbell_Bench_Press', 3, 8, 12), set('Seated_Cable_Rows', 3, 8, 12),
        set('Dumbbell_Shoulder_Press', 3, 8, 12), set('Lying_Leg_Curls', 3, 10, 15, 60), hold('Plank', 3),
      ] },
      { workout: 'Full body B', items: [
        set('Romanian_Deadlift', 3, 6, 10, 150), set('Incline_Dumbbell_Press', 3, 8, 12), set('Wide-Grip_Lat_Pulldown', 3, 8, 12),
        set('Side_Lateral_Raise', 3, 12, 20, 60), set('Barbell_Curl', 3, 8, 12, 60), set('Hanging_Leg_Raise', 3, 8, 15, 60),
      ] },
      { workout: 'Full body C', items: [
        set('Leg_Press', 3, 10, 12, 120), set('Dips_-_Chest_Version', 3, 8, 12), set('Bent_Over_Barbell_Row', 3, 6, 10, 120),
        set('Face_Pull', 3, 12, 15, 60), set('Triceps_Pushdown', 3, 10, 15, 60), set('Standing_Calf_Raises', 4, 10, 15, 60),
      ] },
    ],
  },
  {
    slug: 'upper-lower-4day',
    name: 'Upper and Lower (4-day A/B)',
    summary: '4 distinct workouts a week: strength and hypertrophy variations for upper and lower body.',
    days: [
      { workout: 'Upper A', items: [
        set('Barbell_Bench_Press_-_Medium_Grip', 4, 5, 8, 150), set('Bent_Over_Barbell_Row', 4, 6, 10, 120),
        set('Incline_Dumbbell_Press', 3, 8, 12), set('One-Arm_Dumbbell_Row', 3, 8, 12),
        set('Side_Lateral_Raise', 3, 12, 20, 60), set('Barbell_Curl', 3, 8, 12, 60),
        set('Triceps_Pushdown_-_V-Bar_Attachment', 3, 10, 15, 60),
      ] },
      { workout: 'Lower A', items: [
        set('Barbell_Full_Squat', 4, 5, 8, 180), set('Romanian_Deadlift', 3, 8, 10, 120),
        set('Hack_Squat', 3, 10, 12, 120), set('Seated_Leg_Curl', 3, 10, 15, 60),
        set('Leg_Extensions', 3, 12, 15, 60), set('Standing_Calf_Raises', 4, 10, 15, 60),
      ] },
      { workout: 'Upper B', items: [
        set('Standing_Military_Press', 4, 5, 8, 150), set('Pullups', 4, 6, 10, 120),
        set('Dumbbell_Bench_Press', 3, 8, 12), set('Seated_Cable_Rows', 3, 10, 12),
        set('Cable_Crossover', 3, 12, 15, 60), set('Reverse_Machine_Flyes', 3, 12, 15, 60),
        set('Incline_Dumbbell_Curl', 3, 10, 12, 60), set('Cable_Rope_Overhead_Triceps_Extension', 3, 10, 15, 60),
      ] },
      { workout: 'Lower B', items: [
        set('Barbell_Deadlift', 3, 5, 5, 180), set('Leg_Press', 4, 8, 12, 120),
        set('Barbell_Hip_Thrust', 3, 8, 12, 120), set('Split_Squat_with_Dumbbells', 3, 8, 12),
        set('Lying_Leg_Curls', 3, 10, 15, 60), set('Seated_Calf_Raise', 4, 12, 20, 60),
        set('Cable_Crunch', 3, 10, 15, 60),
      ] },
    ],
  },
  {
    slug: 'bro-split',
    name: 'Bro split (5-day body parts)',
    summary: '5 dedicated workouts a week: Chest, Back, Shoulders, Arms and Legs.',
    days: [
      { workout: 'Chest', items: [
        set('Barbell_Bench_Press_-_Medium_Grip', 4, 6, 10, 150), set('Incline_Dumbbell_Press', 4, 8, 12),
        set('Dips_-_Chest_Version', 3, 8, 12), set('Butterfly', 3, 12, 15, 60), set('Cable_Crossover', 3, 12, 15, 60),
      ] },
      { workout: 'Back', items: [
        set('Wide-Grip_Lat_Pulldown', 4, 8, 12), set('Lying_T-Bar_Row', 4, 8, 10, 120),
        set('Close-Grip_Front_Lat_Pulldown', 3, 10, 12), set('Seated_Cable_Rows', 3, 10, 12),
        set('Hyperextensions_Back_Extensions', 3, 10, 15, 60),
      ] },
      { workout: 'Shoulders', items: [
        set('Standing_Military_Press', 4, 6, 10, 120), set('Arnold_Dumbbell_Press', 3, 8, 12),
        set('Cable_Seated_Lateral_Raise', 4, 12, 20, 60), set('Reverse_Machine_Flyes', 4, 12, 15, 60),
        set('Barbell_Shrug', 3, 10, 15, 60),
      ] },
      { workout: 'Arms', items: [
        set('EZ-Bar_Curl', 4, 8, 12, 60), set('Incline_Dumbbell_Curl', 3, 10, 12, 60),
        set('Hammer_Curls', 3, 10, 12, 60), set('Lying_Triceps_Press', 4, 8, 12, 60),
        set('Triceps_Pushdown_-_V-Bar_Attachment', 3, 10, 15, 60), set('Dips_-_Triceps_Version', 3, 8, 15, 60),
      ] },
      { workout: 'Legs', items: [
        set('Barbell_Squat', 4, 6, 10, 150), set('Leg_Press', 3, 10, 12, 120),
        set('Romanian_Deadlift', 3, 8, 10, 120), set('Leg_Extensions', 3, 12, 15, 60),
        set('Seated_Leg_Curl', 3, 10, 15, 60), set('Thigh_Adductor', 3, 12, 15, 60),
        set('Standing_Calf_Raises', 4, 10, 20, 60),
      ] },
    ],
  },
  {
    slug: 'cardio-hiit',
    name: 'Cardio and HIIT',
    summary: '2 conditioning sessions: steady-state cardio and bodyweight HIIT intervals.',
    days: [
      { workout: 'Cardio', items: [
        interval('Walking_Treadmill', 1, 5, 5, 0, 'Warm-up. Reps are minutes.'),
        interval('Jogging_Treadmill', 1, 20, 30, 60, 'Steady pace. Reps are minutes.'),
        interval('Rowing_Stationary', 1, 10, 15, 60, 'Moderate pace. Reps are minutes.'),
        interval('Bicycling_Stationary', 1, 10, 15, 0, 'Cool-down pace. Reps are minutes.'),
      ] },
      { workout: 'HIIT', items: [
        interval('Rope_Jumping', 4, 40, 60, 20, 'Interval. Reps are seconds.'),
        interval('Mountain_Climbers', 4, 30, 45, 30, 'Interval. Reps are seconds.'),
        interval('Rocket_Jump', 4, 30, 40, 30, 'Interval. Reps are seconds.'),
        interval('Split_Jump', 4, 30, 40, 30, 'Interval. Reps are seconds.'),
        interval('Fast_Skipping', 4, 30, 45, 30, 'Interval. Reps are seconds.'),
        hold('Plank', 3),
      ] },
    ],
  },
  {
    slug: 'mobility',
    name: 'Mobility and recovery',
    summary: '2 gentle sessions to open hips, shoulders, spine and hamstrings.',
    days: [
      { workout: 'Mobility', items: [
        hold('Worlds_Greatest_Stretch', 2), hold('Cat_Stretch', 2), hold('Childs_Pose', 2),
        hold('Dynamic_Chest_Stretch', 2), hold('Dynamic_Back_Stretch', 2), hold('Standing_Hip_Circles', 2),
        hold('Kneeling_Hip_Flexor', 2), hold('90_90_Hamstring', 2), hold('Lying_Glute', 2),
        hold('Ankle_Circles', 2),
      ] },
      { workout: 'Core', items: [
        hold('Plank', 3), set('Dead_Bug', 3, 10, 16, 45), set('Hanging_Leg_Raise', 3, 8, 15, 60),
        set('Cable_Crunch', 3, 12, 15, 60), set('Superman', 3, 12, 15, 45),
      ] },
    ],
  },
];
