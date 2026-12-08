/** Pure rules for the Bio-Metrics plan: what a given date looks like. */
import { addDays, format, subDays } from 'date-fns';
import type { DayKind, DayOverride, PlanMeal, TrainingPlan } from '../types/bioPlan';

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
/** Display order: the week starts on Saturday. */
export const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5] as const;
export const HIJRI_MONTHS = [
  'Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah',
  'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhu al-Qadah', 'Dhu al-Hijjah',
] as const;

export interface HijriDate { day: number; month: number; year: number }

const hijriFormat = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  day: 'numeric', month: 'numeric', year: 'numeric',
});

/** Umm al-Qura date, shifted by the user's moon-sighting offset (in days). */
export function toHijri(date: Date, offset = 0): HijriDate {
  const noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const parts = hijriFormat.formatToParts(addDays(noon, offset));
  const get = (type: string) => parseInt(parts.find((p) => p.type === type)?.value ?? '0', 10);
  return { day: get('day'), month: get('month'), year: get('year') };
}

export const formatHijri = (h: HijriDate) => `${h.day} ${HIJRI_MONTHS[h.month - 1]} ${h.year}`;

export interface FastingState { fasting: boolean; reason: string }

/** Fasting rules without any per-date override. */
export function plannedFasting(date: Date, plan: TrainingPlan): FastingState {
  const h = toHijri(date, plan.hijri_offset);
  // Days on which fasting is not allowed beat every other rule.
  if (h.month === 10 && h.day === 1) return { fasting: false, reason: 'Eid al-Fitr' };
  if (h.month === 12 && h.day === 10) return { fasting: false, reason: 'Eid al-Adha' };
  if (h.month === 12 && h.day >= 11 && h.day <= 13) return { fasting: false, reason: 'Days of Tashreeq' };
  if (h.month === 9) return { fasting: true, reason: 'Ramadan' };
  if (plan.fast_white_days && h.day >= 13 && h.day <= 15) return { fasting: true, reason: 'White day' };
  const weekday = date.getDay();
  if (plan.fasting_weekdays.includes(weekday)) return { fasting: true, reason: `${WEEKDAYS[weekday]} fast` };
  return { fasting: false, reason: '' };
}

export interface ResolvedDay extends FastingState {
  hijri: HijriDate;
  /** null = rest day */
  workout: string | null;
  /** HH:mm, null on a rest day */
  gymTime: string | null;
  kind: DayKind;
  meals: PlanMeal[];
  skipped: boolean;
  offDay: boolean;
  shift: number;
}

export const mealsFor = (plan: TrainingPlan, kind: DayKind) =>
  plan.plan_meals.filter((m) => m.day_kind === kind).sort((a, b) => a.sort_order - b.sort_order);

/** The plan for one date. A per-date override wins over the weekly rules; skipped and off days slide workouts forward. */
export function resolveDay(
  date: Date,
  plan: TrainingPlan,
  override?: DayOverride | null,
  skipped: readonly string[] = [],
  offDays: readonly string[] = [],
): ResolvedDay {
  const planned = plannedFasting(date, plan);
  const forced = override?.fasting ?? null;
  const fasting = forced ?? planned.fasting;
  const reason = forced === null || forced === planned.fasting ? planned.reason : 'Changed for this day';
  const iso = format(date, 'yyyy-MM-dd');
  const isSkipped = skipped.includes(iso);
  const isOffDay = !isSkipped && offDays.includes(iso);
  const shiftedDates = new Set<string>([...skipped, ...offDays]);
  let shift = 0;
  for (const d of shiftedDates) {
    if (d < iso) shift++;
  }
  const day = plan.plan_days.find((d) => d.weekday === subDays(date, shift).getDay());
  const workout = isSkipped || isOffDay ? null : (override?.workout_type ?? day?.workout_type ?? '').trim() || null;
  const time = override?.gym_time ?? day?.gym_time ?? (fasting ? plan.gym_time_fasting : plan.gym_time_normal);
  const kind: DayKind = fasting ? 'fasting' : 'normal';
  return {
    fasting,
    reason,
    hijri: toHijri(date, plan.hijri_offset),
    workout,
    gymTime: workout ? time.slice(0, 5) : null,
    kind,
    meals: mealsFor(plan, kind),
    skipped: isSkipped,
    offDay: isOffDay,
    shift,
  };
}

export function mealTotals(meals: PlanMeal[]) {
  return meals.reduce(
    (t, m) => ({
      kcal: t.kcal + (m.kcal ?? 0),
      protein: t.protein + (m.protein_g ?? 0),
      carbs: t.carbs + (m.carbs_g ?? 0),
      fat: t.fat + (m.fat_g ?? 0),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

/** "20:00" -> "8:00 PM" */
export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
