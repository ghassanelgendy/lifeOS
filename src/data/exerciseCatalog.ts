/**
 * Curated starter gym exercise catalog modeled on free-exercise-db / ExerciseDB:
 * searchable by name, muscle, or equipment, with two-frame demonstration loops and form cues.
 */
import type { ExerciseInput } from '../hooks/useWorkouts';
import { canonicalMuscle, musclesForGroup, regionOf } from './muscles';

export interface CatalogExercise extends Omit<ExerciseInput, 'id'> {
  slug: string;
  equipment: string;
  muscle_group: string;
  primary_muscles: string[];
  secondary_muscles: string[];
  instructions: string[];
  image_urls: string[];
  category?: string;
  force?: string | null;
  mechanic?: string | null;
  level?: string;
}

export const IMG_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';
const demo = (folder: string): string[] => [`${IMG_BASE}/${folder}/0.jpg`, `${IMG_BASE}/${folder}/1.jpg`];

export const EXERCISE_CATALOG: CatalogExercise[] = [
  // ---- Chest & Upper Chest ----
  {
    slug: 'barbell-bench-press',
    name: 'Barbell Bench Press',
    muscle_group: 'Chest',
    equipment: 'Barbell',
    increment_kg: 2.5,
    primary_muscles: ['chest'],
    secondary_muscles: ['triceps', 'front shoulders'],
    image_urls: demo('Barbell_Bench_Press_-_Medium_Grip'),
    instructions: [
      'Lie flat on the bench with eyes under the bar, feet planted firmly, and shoulder blades pinched together.',
      'Grip the bar slightly wider than shoulder width and unrack it over your mid-chest.',
      'Lower the bar under control to your lower sternum with elbows tucked around 45 degrees.',
      'Press back up smoothly until elbows are straight without losing upper-back tightness.',
    ],
  },
  {
    slug: 'incline-dumbbell-press',
    name: 'Incline Dumbbell Press',
    muscle_group: 'Upper chest',
    equipment: 'Dumbbell',
    increment_kg: 2,
    primary_muscles: ['upper chest'],
    secondary_muscles: ['front shoulders', 'triceps'],
    image_urls: demo('Incline_Dumbbell_Press'),
    instructions: [
      'Set an incline bench to 30 degrees and sit back with a dumbbell resting on each thigh.',
      'Kick the dumbbells up to shoulder height with palms facing forward and chest lifted.',
      'Lower the weights slowly until your upper arms are slightly below parallel to the floor.',
      'Press the dumbbells up and slightly inward to lock out above your upper chest.',
    ],
  },
  {
    slug: 'flat-dumbbell-bench-press',
    name: 'Dumbbell Bench Press',
    muscle_group: 'Chest',
    equipment: 'Dumbbell',
    increment_kg: 2,
    primary_muscles: ['chest'],
    secondary_muscles: ['triceps', 'front shoulders'],
    image_urls: demo('Dumbbell_Bench_Press'),
    instructions: [
      'Lie on a flat bench holding dumbbells at chest height with elbows angled roughly 45 degrees.',
      'Press both dumbbells straight up over your chest until arms are nearly locked.',
      'Lower slowly to a comfortable deep stretch at the outside of your chest.',
    ],
  },
  {
    slug: 'cable-chest-fly',
    name: 'Cable Chest Fly',
    muscle_group: 'Chest',
    equipment: 'Cable',
    increment_kg: 2.5,
    primary_muscles: ['chest'],
    secondary_muscles: ['front shoulders'],
    image_urls: demo('Cable_Crossover'),
    instructions: [
      'Set both cable pulleys around chest or shoulder height and step forward into a staggered stance.',
      'Keep a slight bend in your elbows and bring your hands together in a wide hugging arc.',
      'Pause for a second with chest squeezed, then return slowly until you feel a controlled stretch.',
    ],
  },
  {
    slug: 'chest-dips',
    name: 'Chest Dips',
    muscle_group: 'Chest',
    equipment: 'Bodyweight',
    increment_kg: 2.5,
    primary_muscles: ['lower chest', 'chest'],
    secondary_muscles: ['triceps', 'front shoulders'],
    image_urls: demo('Dips_-_Chest_Version'),
    instructions: [
      'Grip parallel dip bars, lock your arms out, and lean your torso slightly forward.',
      'Lower yourself slowly until your shoulders dip just below your elbows.',
      'Push back up to the top while keeping your chest leaned forward.',
    ],
  },
  {
    slug: 'push-up',
    name: 'Push-Up',
    muscle_group: 'Chest',
    equipment: 'Bodyweight',
    increment_kg: 2.5,
    primary_muscles: ['chest'],
    secondary_muscles: ['triceps', 'front shoulders', 'abs'],
    image_urls: demo('Pushups'),
    instructions: [
      'Place hands slightly wider than shoulder width with your body in a straight plank from head to heels.',
      'Lower your chest close to the floor while keeping elbows angled about 45 degrees back.',
      'Press through the floor to return to full lockout without letting your hips sag.',
    ],
  },
  {
    slug: 'machine-chest-press',
    name: 'Machine Chest Press',
    muscle_group: 'Chest',
    equipment: 'Machine',
    increment_kg: 5,
    primary_muscles: ['chest'],
    secondary_muscles: ['triceps', 'front shoulders'],
    image_urls: demo('Machine_Bench_Press'),
    instructions: [
      'Adjust the seat so the handles line up with the middle of your chest.',
      'Keep your shoulder blades pinned to the pad and press the handles forward smoothly.',
      'Control the return until your elbows are aligned with your torso.',
    ],
  },

  // ---- Back & Lower Back ----
  {
    slug: 'pull-up',
    name: 'Pull-Up',
    muscle_group: 'Back',
    equipment: 'Bodyweight',
    increment_kg: 2.5,
    primary_muscles: ['lats', 'upper back'],
    secondary_muscles: ['biceps', 'rear shoulders'],
    image_urls: demo('Pullups'),
    instructions: [
      'Hang from a bar with an overhand grip slightly wider than shoulder width.',
      'Pull your shoulder blades down, then drive your elbows toward your ribs until your chin clears the bar.',
      'Lower all the way down under control to a full hang before the next rep.',
    ],
  },
  {
    slug: 'lat-pulldown',
    name: 'Lat Pulldown',
    muscle_group: 'Back',
    equipment: 'Cable',
    increment_kg: 5,
    primary_muscles: ['lats'],
    secondary_muscles: ['biceps', 'upper back'],
    image_urls: demo('Wide-Grip_Lat_Pulldown'),
    instructions: [
      'Lock your thighs under the pad and grip the bar slightly wider than shoulder width.',
      'Lean back slightly and pull the bar down to your upper chest by driving your elbows downward.',
      'Control the bar back up until your arms and lats are fully stretched.',
    ],
  },
  {
    slug: 'seated-cable-row',
    name: 'Seated Cable Row',
    muscle_group: 'Back',
    equipment: 'Cable',
    increment_kg: 5,
    primary_muscles: ['middle back', 'lats'],
    secondary_muscles: ['biceps', 'rear shoulders'],
    image_urls: demo('Seated_Cable_Rows'),
    instructions: [
      'Sit upright with knees slightly bent and chest proud, holding the V-bar handle.',
      'Pull the handle toward your lower abdomen while squeezing your shoulder blades together.',
      'Extend your arms slowly forward for a full stretch without rounding your lower back.',
    ],
  },
  {
    slug: 'barbell-bent-over-row',
    name: 'Barbell Bent-Over Row',
    muscle_group: 'Back',
    equipment: 'Barbell',
    increment_kg: 2.5,
    primary_muscles: ['middle back', 'lats'],
    secondary_muscles: ['biceps', 'lower back', 'rear shoulders'],
    image_urls: demo('Bent_Over_Barbell_Row'),
    instructions: [
      'Hinge at the hips to about a 45-degree torso angle with a flat back and braced core.',
      'Row the barbell toward your lower ribs while keeping elbows close to your body.',
      'Lower the bar smoothly with control without jerking your torso upright.',
    ],
  },
  {
    slug: 'one-arm-dumbbell-row',
    name: 'One-Arm Dumbbell Row',
    muscle_group: 'Back',
    equipment: 'Dumbbell',
    increment_kg: 2,
    primary_muscles: ['lats', 'middle back'],
    secondary_muscles: ['biceps', 'rear shoulders'],
    image_urls: demo('One-Arm_Dumbbell_Row'),
    instructions: [
      'Brace one hand and knee on a flat bench with your back flat and parallel to the floor.',
      'Pull the dumbbell back toward your hip rather than straight up to your shoulder.',
      'Lower slowly into a full lat stretch at the bottom.',
    ],
  },
  {
    slug: 'barbell-deadlift',
    name: 'Barbell Deadlift',
    muscle_group: 'Lower back',
    equipment: 'Barbell',
    increment_kg: 5,
    primary_muscles: ['lower back', 'glutes', 'hamstrings'],
    secondary_muscles: ['traps', 'quadriceps', 'forearms'],
    image_urls: demo('Barbell_Deadlift'),
    instructions: [
      'Stand with mid-foot directly under the bar, hinge down, and grip just outside your knees.',
      'Pull your chest up to flatten your back and take the slack out of the bar.',
      'Push the floor away with your legs and lock your hips through cleanly at the top.',
      'Hinge back down smoothly keeping the bar close to your thighs and shins.',
    ],
  },
  {
    slug: 'back-extension',
    name: 'Back Extension',
    muscle_group: 'Lower back',
    equipment: 'Bodyweight',
    increment_kg: 2.5,
    primary_muscles: ['lower back'],
    secondary_muscles: ['glutes', 'hamstrings'],
    image_urls: demo('Hyperextensions_Back_Extensions'),
    instructions: [
      'Position the pad right below your hip crease so you can hinge freely from the hips.',
      'Lower your torso with a neutral spine, then squeeze glutes and lower back to rise to a straight line.',
      'Avoid over-arching past neutral at the top.',
    ],
  },

  // ---- Shoulders & Traps ----
  {
    slug: 'overhead-barbell-press',
    name: 'Overhead Barbell Press',
    muscle_group: 'Shoulders',
    equipment: 'Barbell',
    increment_kg: 2.5,
    primary_muscles: ['front shoulders', 'side shoulders'],
    secondary_muscles: ['triceps', 'upper chest', 'traps'],
    image_urls: demo('Standing_Military_Press'),
    instructions: [
      'Hold the bar at your upper chest just outside shoulder width with glutes and core braced.',
      'Press the bar straight overhead, moving your head slightly back then through once it clears.',
      'Lower under control back to your collarbones.',
    ],
  },
  {
    slug: 'seated-dumbbell-shoulder-press',
    name: 'Dumbbell Shoulder Press',
    muscle_group: 'Shoulders',
    equipment: 'Dumbbell',
    increment_kg: 2,
    primary_muscles: ['front shoulders', 'side shoulders'],
    secondary_muscles: ['triceps'],
    image_urls: demo('Dumbbell_Shoulder_Press'),
    instructions: [
      'Sit upright against a high-incline bench holding dumbbells at ear level.',
      'Press both weights smoothly overhead without clanging them together.',
      'Lower slowly back to ear height with elbows slightly in front of your torso.',
    ],
  },
  {
    slug: 'dumbbell-lateral-raise',
    name: 'Dumbbell Lateral Raise',
    muscle_group: 'Side shoulders',
    equipment: 'Dumbbell',
    increment_kg: 1,
    primary_muscles: ['side shoulders'],
    secondary_muscles: ['traps'],
    image_urls: demo('Side_Lateral_Raise'),
    instructions: [
      'Stand tall holding light dumbbells at your sides with a soft bend in the elbows.',
      'Raise your arms out to the sides in a slight forward plane until parallel to the floor.',
      'Pause briefly at shoulder height and lower slowly over 2–3 seconds.',
    ],
  },
  {
    slug: 'cable-lateral-raise',
    name: 'Cable Lateral Raise',
    muscle_group: 'Side shoulders',
    equipment: 'Cable',
    increment_kg: 1.25,
    primary_muscles: ['side shoulders'],
    secondary_muscles: ['traps'],
    image_urls: demo('Cable_Seated_Lateral_Raise'),
    instructions: [
      'Set the pulley at wrist or knee height and hold the handle across your body.',
      'Sweep your arm smoothly out to shoulder height keeping tension constant throughout.',
      'Lower slowly back across your thigh without letting the stack slam.',
    ],
  },
  {
    slug: 'face-pull',
    name: 'Rope Face Pull',
    muscle_group: 'Rear shoulders',
    equipment: 'Cable',
    increment_kg: 2.5,
    primary_muscles: ['rear shoulders'],
    secondary_muscles: ['traps', 'upper back'],
    image_urls: demo('Face_Pull'),
    instructions: [
      'Set a rope attachment around eye level and grip with thumbs pointing back toward you.',
      'Pull the rope toward your forehead while flaring your elbows high and rotating your hands back.',
      'Squeeze your rear delts and upper back for a beat, then extend slowly.',
    ],
  },
  {
    slug: 'rear-delt-fly',
    name: 'Reverse Pec Deck Fly',
    muscle_group: 'Rear shoulders',
    equipment: 'Machine',
    increment_kg: 2.5,
    primary_muscles: ['rear shoulders'],
    secondary_muscles: ['upper back'],
    image_urls: demo('Reverse_Machine_Flyes'),
    instructions: [
      'Sit facing the chest pad with handles set at shoulder height.',
      'Sweep your arms back in a wide arc without shrugging your shoulders up.',
      'Control the return to maintain steady tension on the rear delts.',
    ],
  },
  {
    slug: 'dumbbell-shrug',
    name: 'Dumbbell Shrug',
    muscle_group: 'Traps',
    equipment: 'Dumbbell',
    increment_kg: 2,
    primary_muscles: ['traps'],
    secondary_muscles: ['forearms'],
    image_urls: demo('Dumbbell_Shrug'),
    instructions: [
      'Hold heavy dumbbells at your sides with arms straight.',
      'Elevate your shoulders straight up toward your ears and hold for one full second.',
      'Lower smoothly to a complete stretch at the bottom.',
    ],
  },

  // ---- Biceps & Triceps ----
  {
    slug: 'barbell-bicep-curl',
    name: 'Barbell Bicep Curl',
    muscle_group: 'Biceps',
    equipment: 'Barbell',
    increment_kg: 2.5,
    primary_muscles: ['biceps'],
    secondary_muscles: ['forearms'],
    image_urls: demo('Barbell_Curl'),
    instructions: [
      'Stand tall holding a barbell or EZ bar with an underhand shoulder-width grip.',
      'Keep your elbows pinned to your sides and curl the bar up to shoulder height.',
      'Lower slowly to full arm extension without swinging your torso.',
    ],
  },
  {
    slug: 'incline-dumbbell-curl',
    name: 'Incline Dumbbell Curl',
    muscle_group: 'Biceps',
    equipment: 'Dumbbell',
    increment_kg: 1,
    primary_muscles: ['biceps'],
    secondary_muscles: ['forearms'],
    image_urls: demo('Incline_Dumbbell_Curl'),
    instructions: [
      'Sit back on a 45-degree incline bench letting your arms hang straight down behind your torso.',
      'Curl the dumbbells up while keeping your upper arms stationary.',
      'Lower all the way back to a deep stretch in the biceps.',
    ],
  },
  {
    slug: 'hammer-curl',
    name: 'Dumbbell Hammer Curl',
    muscle_group: 'Biceps',
    equipment: 'Dumbbell',
    increment_kg: 1,
    primary_muscles: ['biceps', 'brachialis'],
    secondary_muscles: ['forearms'],
    image_urls: demo('Hammer_Curls'),
    instructions: [
      'Hold dumbbells at your sides with palms facing each other (neutral grip).',
      'Curl the weights up toward your shoulders while keeping wrists neutral and elbows tucked.',
      'Lower smoothly under full control.',
    ],
  },
  {
    slug: 'cable-tricep-pushdown',
    name: 'Cable Tricep Pushdown',
    muscle_group: 'Triceps',
    equipment: 'Cable',
    increment_kg: 2.5,
    primary_muscles: ['triceps'],
    secondary_muscles: [],
    image_urls: demo('Triceps_Pushdown_-_Rope_Attachment'),
    instructions: [
      'Attach a rope or straight bar to a high pulley and tuck your elbows tight to your ribs.',
      'Press down until your arms are fully straight, spreading the rope slightly at the bottom.',
      'Control the handle back up until forearms touch biceps.',
    ],
  },
  {
    slug: 'overhead-cable-tricep-extension',
    name: 'Overhead Cable Tricep Extension',
    muscle_group: 'Triceps',
    equipment: 'Cable',
    increment_kg: 2.5,
    primary_muscles: ['triceps'],
    secondary_muscles: [],
    image_urls: demo('Cable_Rope_Overhead_Triceps_Extension'),
    instructions: [
      'Face away from the cable stack holding the rope behind your head with elbows pointed forward.',
      'Extend your arms fully forward and up until triceps are fully contracted.',
      'Bend elbows slowly back into a deep overhead stretch.',
    ],
  },
  {
    slug: 'ez-bar-skull-crusher',
    name: 'Skull Crusher',
    muscle_group: 'Triceps',
    equipment: 'Barbell',
    increment_kg: 2.5,
    primary_muscles: ['triceps'],
    secondary_muscles: [],
    image_urls: demo('EZ-Bar_Skullcrusher'),
    instructions: [
      'Lie on a flat bench holding an EZ bar straight above your shoulders.',
      'Keep upper arms angled slightly back and bend elbows to lower the bar behind your forehead.',
      'Extend cleanly back to lockout.',
    ],
  },

  // ---- Legs: Quads, Hamstrings, Glutes, Inner Thighs, Calves ----
  {
    slug: 'barbell-back-squat',
    name: 'Barbell Back Squat',
    muscle_group: 'Quadriceps',
    equipment: 'Barbell',
    increment_kg: 2.5,
    primary_muscles: ['quadriceps', 'glutes'],
    secondary_muscles: ['hamstrings', 'lower back', 'abs'],
    image_urls: demo('Barbell_Full_Squat'),
    instructions: [
      'Rest the bar across your upper traps, brace your core, and stand with feet shoulder-width apart.',
      'Sit down and back, letting knees track over toes until thighs are at least parallel to the floor.',
      'Drive up powerfully through the whole foot back to standing.',
    ],
  },
  {
    slug: 'leg-press',
    name: 'Leg Press',
    muscle_group: 'Quadriceps',
    equipment: 'Machine',
    increment_kg: 5,
    primary_muscles: ['quadriceps'],
    secondary_muscles: ['glutes', 'hamstrings'],
    image_urls: demo('Leg_Press'),
    instructions: [
      'Place feet shoulder-width on the sled and keep your lower back flat against the pad.',
      'Lower the sled slowly until knees bend past 90 degrees without lifting your hips off the seat.',
      'Press back up just short of snapping your knees into hard lockout.',
    ],
  },
  {
    slug: 'bulgarian-split-squat',
    name: 'Bulgarian Split Squat',
    muscle_group: 'Quadriceps',
    equipment: 'Dumbbell',
    increment_kg: 2,
    primary_muscles: ['quadriceps', 'glutes'],
    secondary_muscles: ['hamstrings', 'abs'],
    image_urls: demo('Single_Leg_Squat'),
    instructions: [
      'Place the top of your back foot on a bench behind you and stand tall with dumbbells at your sides.',
      'Lower your back knee toward the floor keeping your front shin stable and torso slightly leaned.',
      'Drive through your front foot to stand back up.',
    ],
  },
  {
    slug: 'leg-extension',
    name: 'Leg Extension',
    muscle_group: 'Quadriceps',
    equipment: 'Machine',
    increment_kg: 5,
    primary_muscles: ['quadriceps'],
    secondary_muscles: [],
    image_urls: demo('Leg_Extensions'),
    instructions: [
      'Align your knee joint with the machine pivot and set the shin pad right above your ankles.',
      'Extend your knees smoothly to full lockout and squeeze your quads for a second.',
      'Lower slowly under control.',
    ],
  },
  {
    slug: 'romanian-deadlift',
    name: 'Romanian Deadlift (RDL)',
    muscle_group: 'Hamstrings',
    equipment: 'Barbell',
    increment_kg: 2.5,
    primary_muscles: ['hamstrings', 'glutes'],
    secondary_muscles: ['lower back', 'forearms'],
    image_urls: demo('Romanian_Deadlift'),
    instructions: [
      'Stand holding a barbell or dumbbells at thigh height with a soft knee bend.',
      'Push your hips straight back keeping the weight close to your legs until you feel a deep hamstring stretch.',
      'Drive your hips forward to stand tall, squeezing your glutes at the top.',
    ],
  },
  {
    slug: 'seated-leg-curl',
    name: 'Seated Leg Curl',
    muscle_group: 'Hamstrings',
    equipment: 'Machine',
    increment_kg: 5,
    primary_muscles: ['hamstrings'],
    secondary_muscles: ['calves'],
    image_urls: demo('Seated_Leg_Curl'),
    instructions: [
      'Lock the lap pad firmly across your thighs so your hips stay anchored.',
      'Curl the heel pad underneath the seat as far as possible and pause briefly.',
      'Return slowly until your legs are nearly straight.',
    ],
  },
  {
    slug: 'lying-leg-curl',
    name: 'Lying Leg Curl',
    muscle_group: 'Hamstrings',
    equipment: 'Machine',
    increment_kg: 5,
    primary_muscles: ['hamstrings'],
    secondary_muscles: ['calves'],
    image_urls: demo('Lying_Leg_Curls'),
    instructions: [
      'Lie face down with the roller pad sitting just above your heels.',
      'Keep your hips pressed into the bench as you curl your heels toward your glutes.',
      'Lower smoothly under control.',
    ],
  },
  {
    slug: 'barbell-hip-thrust',
    name: 'Barbell Hip Thrust',
    muscle_group: 'Glutes',
    equipment: 'Barbell',
    increment_kg: 5,
    primary_muscles: ['glutes'],
    secondary_muscles: ['hamstrings', 'quadriceps'],
    image_urls: demo('Barbell_Hip_Thrust'),
    instructions: [
      'Rest your upper back across a bench with a padded barbell over your hips and knees bent 90 degrees at the top.',
      'Drive through your heels to lift your hips until your torso is parallel to the floor.',
      'Squeeze glutes hard at the top with chin tucked, then lower with control.',
    ],
  },
  {
    slug: 'hip-adduction-machine',
    name: 'Hip Adduction Machine',
    muscle_group: 'Inner thighs',
    equipment: 'Machine',
    increment_kg: 5,
    primary_muscles: ['adductors'],
    secondary_muscles: ['glutes'],
    image_urls: demo('Thigh_Adductor'),
    instructions: [
      'Sit upright with inner knees resting comfortably against the pads.',
      'Squeeze your thighs together smoothly until the pads meet.',
      'Control the return back into a comfortable stretch.',
    ],
  },
  {
    slug: 'standing-calf-raise',
    name: 'Standing Calf Raise',
    muscle_group: 'Calves',
    equipment: 'Machine',
    increment_kg: 5,
    primary_muscles: ['calves'],
    secondary_muscles: [],
    image_urls: demo('Standing_Calf_Raises'),
    instructions: [
      'Stand with the balls of your feet on the platform and drop your heels into a full stretch.',
      'Press up onto your big toes as high as possible and pause for one second.',
      'Lower slowly back into a 1–2 second stretch at the bottom.',
    ],
  },
  {
    slug: 'seated-calf-raise',
    name: 'Seated Calf Raise',
    muscle_group: 'Calves',
    equipment: 'Machine',
    increment_kg: 2.5,
    primary_muscles: ['calves'],
    secondary_muscles: [],
    image_urls: demo('Seated_Calf_Raise'),
    instructions: [
      'Rest the knee pad just above your knees with the balls of your feet on the step.',
      'Lower heels deeply, then press up high and squeeze your calves.',
    ],
  },

  // ---- Abs / Core ----
  {
    slug: 'cable-crunch',
    name: 'Kneeling Cable Crunch',
    muscle_group: 'Abs',
    equipment: 'Cable',
    increment_kg: 2.5,
    primary_muscles: ['abs'],
    secondary_muscles: [],
    image_urls: demo('Cable_Crunch'),
    instructions: [
      'Kneel below a high pulley holding the rope handles beside your ears.',
      'Keep your hips fixed and round your spine downward, bringing ribs toward pelvis.',
      'Return slowly under control without sitting back onto your heels.',
    ],
  },
  {
    slug: 'hanging-leg-raise',
    name: 'Hanging Leg Raise',
    muscle_group: 'Abs',
    equipment: 'Bodyweight',
    increment_kg: 2.5,
    primary_muscles: ['abs'],
    secondary_muscles: ['hip flexors', 'forearms'],
    image_urls: demo('Hanging_Leg_Raise'),
    instructions: [
      'Hang from a pull-up bar with shoulders slightly engaged so you do not swing.',
      'Curl your pelvis upward as you raise your legs (or knees) toward your chest.',
      'Lower slowly without letting momentum take over.',
    ],
  },
  {
    slug: 'plank',
    name: 'Forearm Plank',
    muscle_group: 'Abs',
    equipment: 'Bodyweight',
    increment_kg: 2.5,
    primary_muscles: ['abs'],
    secondary_muscles: ['lower back', 'shoulders'],
    image_urls: demo('Plank'),
    instructions: [
      'Support your body on your forearms and toes in a straight line.',
      'Tuck your pelvis slightly, brace your abs hard, and breathe steadily.',
    ],
  },
];

export const CATALOG_MUSCLE_FILTERS = [
  'All',
  'Chest',
  'Upper chest',
  'Back',
  'Lower back',
  'Shoulders',
  'Side shoulders',
  'Rear shoulders',
  'Traps',
  'Biceps',
  'Triceps',
  'Forearms',
  'Quadriceps',
  'Hamstrings',
  'Glutes',
  'Inner thighs',
  'Calves',
  'Abs',
  'Neck',
] as const;

const words = (text: string) => text.toLowerCase().replace(/[-_]/g, ' ');

/** Every word of the query must appear in the name, muscles or equipment. */
export function searchExerciseCatalog(
  query: string,
  muscleFilter = 'All',
  items: CatalogExercise[] = EXERCISE_CATALOG,
  equipment = 'All'
): CatalogExercise[] {
  const terms = words(query).split(/\s+/).filter(Boolean);
  const mf = muscleFilter.trim().toLowerCase();
  const wanted = mf && mf !== 'all' ? musclesForGroup(muscleFilter).map(canonicalMuscle) : [];
  return items.filter((item) => {
    if (equipment !== 'All' && item.equipment !== equipment) return false;
    if (mf && mf !== 'all') {
      if (wanted.length === 0) {
        const matchesGroup = item.muscle_group.toLowerCase() === mf;
        const matchesPrimary = item.primary_muscles.some((m) => m.toLowerCase().includes(mf));
        if (!matchesGroup && !matchesPrimary) return false;
      } else {
        const matches = item.primary_muscles.some((p) => {
          const cp = canonicalMuscle(p);
          return wanted.some(
            (w) => cp.muscle === w.muscle && (w.region === undefined || regionOf(item.name, p) === w.region)
          );
        });
        if (!matches) return false;
      }
    }
    if (terms.length === 0) return true;
    const text = words(
      [item.name, item.muscle_group, item.equipment, ...item.primary_muscles, ...item.secondary_muscles].join(' ')
    );
    return terms.every((term) => text.includes(term));
  });
}
