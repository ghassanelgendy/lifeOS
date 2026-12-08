import { describe, expect, it } from 'vitest';
import { isHabitScheduledForDate, getHabitStreak } from '../hooks/useHabits.web';
import { PLAN_NS as SERVER_NS, planPushes, planSourceFor } from '../../supabase/functions/_shared/planDays';
import { v5 as uuidv5 } from 'uuid';
import { planCalendarItems } from './planCalendar';
import {
  editedEntries, isListedHabit, mealsComplete, planHabitId, PLAN_NS, planSourceOf, scheduleChange, type PlanInputs,
} from './planHabits';
import { buildPlanReminders, planReminderSettled } from './planReminders';
import type { Habit } from '../types/schema';

const U = '00000000-0000-4000-8000-000000000001';
// 2026-04-06 is a Monday, outside Ramadan.
const TODAY = '2026-04-13';
const inputs: PlanInputs = {
  plan: {
    id: 'p', fasting_weekdays: [4], fast_white_days: false, hijri_offset: 0,
    gym_time_normal: '18:00', gym_time_fasting: '21:00',
    plan_days: [{ weekday: 1, workout_type: 'Push', gym_time: null }],
    plan_meals: [{ id: 'm1', day_kind: 'normal', sort_order: 1 }, { id: 'm2', day_kind: 'normal', sort_order: 2 }],
  } as unknown as PlanInputs['plan'],
  overrides: [],
  skipped: [],
  maghrib: () => '18:05',
};

const anchor = (source: 'gym' | 'meals' | 'fasting', extra: Partial<Habit> = {}) => ({
  id: planHabitId(U, source), user_id: U, title: source, frequency: 'Weekly', week_days: [-1], is_archived: false,
  created_at: '2026-04-05T10:00:00', updated_at: '2026-04-05T10:00:00', notify_enabled: true, plan_schedule: {},
  ...extra,
}) as unknown as Habit;

describe('plan habits', () => {
  it('knows an anchor by its id alone', () => {
    expect(planSourceOf(anchor('gym', { week_days: [1, 2], frequency: 'Daily' }))).toBe('gym');
    expect(planSourceOf({ id: planHabitId(U, 'gym'), user_id: 'someone-else' })).toBeNull();
    expect(isListedHabit(anchor('gym', { show_in_tasks: true }))).toBe(false);
    expect(isListedHabit({ id: 'x', user_id: U, show_in_tasks: true })).toBe(true);
  });

  it('fills missing past dates and never rewrites recorded ones', () => {
    const habit = anchor('gym', { plan_schedule: { '2026-04-06': { due: false } } });
    const change = scheduleChange(habit, 'gym', inputs, TODAY);
    expect(change.fill['2026-04-06']).toBeUndefined();
    expect(change.fill['2026-04-07']).toEqual({ due: false });
    expect(change.set['2026-04-13']).toEqual({ due: true, time: '18:00', label: 'Push' });
    expect(Object.keys(change.set).every((d) => d >= TODAY)).toBe(true);
    // Nothing before the habit existed.
    expect(change.fill['2026-04-04']).toBeUndefined();
  });

  it('lets an edit rewrite only what it touched', () => {
    const skipped = { ...inputs, skipped: ['2026-04-06'] };
    const skip = editedEntries('gym', { kind: 'skip', date: '2026-04-06' }, skipped, TODAY);
    expect(skip['2026-04-06']?.due).toBe(false);
    expect(editedEntries('meals', { kind: 'skip', date: '2026-04-06' }, skipped, TODAY)).toEqual({});
    const off = { ...inputs, offDays: ['2026-04-06'] };
    const offEdit = editedEntries('gym', { kind: 'off', date: '2026-04-06' }, off, TODAY);
    expect(offEdit['2026-04-06']?.due).toBe(false);
    expect(offEdit['2026-04-07']).toMatchObject({ due: true, label: 'Push' });
    expect(editedEntries('meals', { kind: 'off', date: '2026-04-06' }, off, TODAY)).toEqual({});
    const changed = { ...inputs, overrides: [{ date: '2026-04-07', fasting: true, workout_type: null, gym_time: null }] };
    const fasting = editedEntries('fasting', { kind: 'override', date: '2026-04-07', before: null }, changed, TODAY);
    expect(Object.keys(fasting)).toEqual(['2026-04-07']);
  });

  it('is complete only with every planned meal', () => {
    expect(mealsComplete(['m1', 'm2'], ['m1'])).toBe(false);
    expect(mealsComplete(['m1', 'm2'], ['m2', 'm1'])).toBe(true);
    expect(mealsComplete([], [])).toBe(false);
  });

  it('is due and counts streaks by its schedule, so a skipped day breaks nothing', () => {
    const now = new Date();
    const day = (back: number) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const habit = anchor('gym', {
      created_at: `${day(10)}T00:00:00`,
      plan_schedule: { [day(3)]: { due: true }, [day(2)]: { due: false }, [day(1)]: { due: true } },
    });
    expect(isHabitScheduledForDate(habit, new Date(`${day(2)}T12:00:00`))).toBe(false);
    expect(isHabitScheduledForDate(habit, new Date(`${day(1)}T12:00:00`))).toBe(true);
    expect(getHabitStreak(habit, [day(3), day(1)])).toBe(2);
  });
});

describe('plan reminders and calendar', () => {
  const schedule = {
    '2026-04-13': { due: true, time: '18:00', label: 'Push' },
    '2026-04-16': { due: true, time: '18:05', label: 'Fasting' },
  };
  const now = new Date(2026, 3, 13, 8, 0);

  it('reminds before the gym and stays quiet once done or switched off', () => {
    const habit = anchor('gym', { plan_schedule: { '2026-04-13': schedule['2026-04-13'] } });
    const [reminder] = buildPlanReminders({ habits: [habit], logs: [], now, privacy: false, lang: 'en' });
    expect(reminder.at).toEqual(new Date(2026, 3, 13, 17, 30));
    expect(reminder.body).toContain('Push');
    const [hidden] = buildPlanReminders({ habits: [habit], logs: [], now, privacy: true, lang: 'en' });
    expect(`${hidden.title} ${hidden.body}`).not.toMatch(/Push|[Gg]ym/);
    const logs = [{ habit_id: habit.id, date: TODAY, completed: true }];
    expect(buildPlanReminders({ habits: [habit], logs, now, privacy: false, lang: 'en' })).toEqual([]);
    expect(planReminderSettled(reminder.extra, [habit], logs, TODAY)).toBe(true);
    expect(planReminderSettled(reminder.extra, [habit], [], TODAY)).toBe(false);
    expect(buildPlanReminders({ habits: [{ ...habit, notify_enabled: false }], logs: [], now, privacy: false })).toEqual([]);
  });

  it('warns the evening before a fast', () => {
    const habit = anchor('fasting', { plan_schedule: { '2026-04-16': schedule['2026-04-16'] } });
    const kinds = buildPlanReminders({ habits: [habit], logs: [], now, privacy: false, lang: 'en' })
      .map((r) => [r.extra.kind, r.at.getDate(), r.at.getHours()]);
    expect(kinds).toEqual([['eve', 15, 20], ['fast', 16, 18]]);
  });

  it('shows due days as read-only calendar items and hides the label in privacy', () => {
    const habit = anchor('gym', { plan_schedule: schedule });
    const logs = [{ habit_id: habit.id, date: TODAY, completed: true }];
    const items = planCalendarItems([habit], logs, new Date(2026, 3, 12), new Date(2026, 3, 18), { lang: 'en', privacy: false });
    expect(items.map((i) => i.title)).toEqual(['✓ Gym: Push', 'Gym: Fasting']);
    expect(items[0]).toMatchObject({ isIcal: true, isPlan: true, all_day: false });
    const hidden = planCalendarItems([habit], [], new Date(2026, 3, 13), new Date(2026, 3, 13), { lang: 'en', privacy: true });
    expect(hidden[0].title).toBe('Gym');
  });
});

describe('server reading of plan habits', () => {
  it('derives the same ids and reminder times as the app', () => {
    expect(SERVER_NS).toBe(PLAN_NS);
    expect(planSourceFor(planHabitId(U, 'meals'), U, uuidv5)).toBe('meals');
    const row = { id: 'x', days: { '2026-04-13': { due: true, time: '18:00' } }, prefs: { gymLeadMin: 45 } };
    expect(planPushes('gym', row, null, TODAY)).toEqual([{ kind: 'gym', date: TODAY, minute: 17 * 60 + 15 }]);
    expect(planPushes('meals', row, '20:30:00', TODAY)).toEqual([{ kind: 'meals', date: TODAY, minute: 20 * 60 + 30 }]);
    expect(planPushes('fasting', row, null, '2026-04-12')).toEqual([{ kind: 'eve', date: TODAY, minute: 20 * 60 }]);
  });
});
