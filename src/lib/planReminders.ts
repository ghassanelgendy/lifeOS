/** Reminders for plan habits, built from their rows alone: a plan that cannot load blocks nothing. */
import { addDays, format } from 'date-fns';
import { isPlanTime, planEntry, planPrefs, planSourceOf, type PlanHabitRow, type PlanSource } from './planHabits';
import { reminderLanguage, reminderText } from './reminderText';
import type { AppLanguage } from './i18n/types';

export interface PlanReminderHabit extends PlanHabitRow {
  id: string;
  title: string;
  is_archived?: boolean;
  notify_enabled?: boolean;
  notify_time?: string | null;
}

export type PlanReminderKind = 'gym' | 'meals' | 'eve' | 'fast';

export interface PlanReminder {
  id: number;
  at: Date;
  title: string;
  body: string;
  actionTypeId?: 'plan-gym-actions' | 'plan-meals-actions' | 'plan-fast-actions';
  extra: { planSource: PlanSource; kind: PlanReminderKind; habitId: string; userId: string; date: string };
}

interface Input {
  habits: PlanReminderHabit[];
  logs: { habit_id: string; date?: string; completed?: boolean }[];
  now: Date;
  days?: number;
  privacy: boolean;
  lang?: AppLanguage;
}

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = text.charCodeAt(i) + ((h << 5) - h);
  return Math.abs(h | 0);
}

const at = (day: Date, time: string, minutesBefore = 0) => {
  const [h, m] = time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m - minutesBefore);
};

export function buildPlanReminders({ habits, logs, now, days = 7, privacy, lang = reminderLanguage() }: Input): PlanReminder[] {
  const out: PlanReminder[] = [];
  const end = addDays(now, days);
  const today = format(now, 'yyyy-MM-dd');

  for (const habit of habits) {
    const source = planSourceOf(habit);
    if (!source || habit.is_archived || !habit.notify_enabled) continue;
    const prefs = planPrefs(habit);
    const done = (date: string) => logs.some((l) => l.habit_id === habit.id && (l.date ?? today) === date && l.completed);
    const add = (kind: PlanReminderKind, date: string, when: Date, title: string, body: string, actionTypeId?: PlanReminder['actionTypeId']) => {
      if (when <= now || when > end || done(date)) return;
      out.push({
        id: hash(`plan-${source}-${kind}-${date}`),
        at: when,
        // The lock screen must not say what the plan is.
        title: privacy ? reminderText('healthTitle', '', lang) : title,
        body: privacy ? reminderText('healthBody', '', lang) : body,
        ...(actionTypeId ? { actionTypeId } : {}),
        extra: { planSource: source, kind, habitId: habit.id, userId: habit.user_id!, date },
      });
    };

    // One day beyond the window: a long gym lead or a fast's eve can fall inside it.
    for (let i = 0; i <= days + 1; i++) {
      const day = addDays(now, i);
      const date = format(day, 'yyyy-MM-dd');
      const entry = planEntry(habit, date);
      if (source === 'fasting') {
        const tomorrow = addDays(day, 1);
        const next = format(tomorrow, 'yyyy-MM-dd');
        // Only before the first day of a run of fasts, or Ramadan would remind thirty times.
        if (prefs.fastingEve && !entry?.due && planEntry(habit, next)?.due) {
          add('eve', next, at(day, prefs.fastingEveTime), reminderText('eveTitle', '', lang), reminderText('eveBody', '', lang));
        }
        if (entry?.due && entry.time) {
          add('fast', date, at(day, entry.time), reminderText('fastTitle', '', lang), reminderText('fastBody', '', lang), 'plan-fast-actions');
        }
      } else if (entry?.due && source === 'gym' && entry.time) {
        add('gym', date, at(day, entry.time, prefs.gymLeadMin),
          reminderText('gymTitle', '', lang), reminderText('gymBody', `${entry.label ?? ''} ${entry.time}`.trim(), lang), 'plan-gym-actions');
      } else if (entry?.due && source === 'meals') {
        const time = habit.notify_time?.slice(0, 5);
        add('meals', date, at(day, isPlanTime(time) ? time : '21:00'),
          reminderText('mealsTitle', '', lang), reminderText('mealsBody', '', lang), 'plan-meals-actions');
      }
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** A snoozed plan reminder whose day is no longer due, done, or switched off. */
export function planReminderSettled(
  extra: Record<string, unknown>,
  habits: PlanReminderHabit[],
  logs: Input['logs'],
  today: string,
): boolean {
  const habit = habits.find((h) => h.id === extra.habitId);
  const date = String(extra.date);
  if (!habit?.notify_enabled || !planEntry(habit, date)?.due) return true;
  return date === today && logs.some((l) => l.habit_id === habit.id && (l.date ?? today) === date && l.completed === true);
}
