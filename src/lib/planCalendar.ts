/** Plan habits as read-only calendar items, taken from their saved schedules. */
import { addMinutes, format } from 'date-fns';
import { translateUiPhrase } from './i18n';
import type { AppLanguage } from './i18n/types';
import { dateRange, planEntry, planSourceOf, type PlanSource } from './planHabits';
import { reminderText } from './reminderText';
import type { CalendarEvent, Habit, HabitLog } from '../types/schema';

export interface PlanCalendarItem extends CalendarEvent {
  /** Read-only, like a subscribed event. */
  isIcal: true;
  isPlan: true;
  planSource: PlanSource;
}

const COLORS: Record<PlanSource, string> = { gym: '#f97316', meals: '#22c55e', fasting: '#8b5cf6' };

export function planCalendarItems(
  habits: Habit[],
  logs: Pick<HabitLog, 'habit_id' | 'date' | 'completed'>[],
  from: Date,
  to: Date,
  { lang, privacy }: { lang: AppLanguage; privacy: boolean },
): PlanCalendarItem[] {
  const out: PlanCalendarItem[] = [];
  const dates = dateRange(format(from, 'yyyy-MM-dd'), format(to, 'yyyy-MM-dd'));
  for (const habit of habits) {
    const source = planSourceOf(habit);
    if (!source || habit.is_archived) continue;
    for (const date of dates) {
      const entry = planEntry(habit, date);
      if (!entry?.due) continue;
      const [y, m, d] = date.split('-').map(Number);
      const timed = source === 'gym' && !!entry.time;
      const [h, min] = timed ? entry.time!.split(':').map(Number) : [0, 0];
      const start = new Date(y, m - 1, d, h, min);
      const end = timed ? addMinutes(start, 60) : new Date(y, m - 1, d, 23, 59);
      const name = reminderText(source, '', lang);
      // Privacy mode names the item but not the workout or the reason for a fast.
      const label = privacy || source === 'meals' || !entry.label ? '' : translateUiPhrase(entry.label, lang) ?? entry.label;
      const done = logs.some((l) => l.habit_id === habit.id && l.date === date && l.completed);
      out.push({
        id: `plan-${source}-${date}`,
        title: `${done ? '✓ ' : ''}${name}${label ? `: ${label}` : ''}`,
        type: 'Event',
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        all_day: !timed,
        color: COLORS[source],
        is_completed: done,
        recurrence: 'none',
        created_at: habit.created_at,
        updated_at: habit.updated_at,
        isIcal: true,
        isPlan: true,
        planSource: source,
      });
    }
  }
  return out;
}
