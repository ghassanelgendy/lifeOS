import { beforeEach, describe, expect, it, vi } from 'vitest';
import { enqueuePlanAction, pendingPlanActions, removePlanAction, type PlanAction } from './planActions';
import { planHabitId } from './planHabits';
import { syncPlanSchedules } from './planSync';

const db = vi.hoisted(() => ({
  results: {} as Record<string, { data: unknown; error: unknown }>,
  rpc: [] as unknown[][],
}));
vi.mock('./offlineSync', () => ({ isOnline: () => true }));
vi.mock('./supabase', () => {
  const query = (table: string) => {
    const q: Record<string, unknown> = {};
    for (const name of ['select', 'in', 'eq', 'gte', 'lte', 'update', 'maybeSingle']) q[name] = () => q;
    q.then = (resolve: (v: unknown) => unknown) => resolve(db.results[table] ?? { data: null, error: null });
    return q;
  };
  return { supabase: { from: query, rpc: async (...args: unknown[]) => (db.rpc.push(args), { error: null }) } };
});

const U = '00000000-0000-4000-8000-000000000001';
const anchor = {
  id: planHabitId(U, 'gym'), user_id: U, created_at: new Date().toISOString(),
  frequency: 'Weekly', week_days: [-1], is_archived: false, plan_schedule: {},
};
const plan = {
  id: 'p', fasting_weekdays: [], fast_white_days: false, hijri_offset: 0, gym_time_normal: '18:00', gym_time_fasting: '21:00',
  plan_days: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, workout_type: 'Push', gym_time: null })), plan_meals: [],
};

describe('plan schedule sync', () => {
  beforeEach(() => {
    db.rpc.length = 0;
    db.results = { habits: { data: [anchor], error: null }, training_plans: { data: plan, error: null } };
  });

  it('writes the coming days through the merge function', async () => {
    expect(await syncPlanSchedules(U)).toBe(true);
    const [name, args] = db.rpc[0] as [string, { p_habit_id: string; p_set: object }];
    expect(name).toBe('merge_plan_schedule');
    expect(args.p_habit_id).toBe(anchor.id);
    expect(Object.keys(args.p_set)).toHaveLength(31);
  });

  it.each(['habits', 'training_plans', 'day_overrides', 'user_app_settings'])('writes nothing when %s fails to load', async (table) => {
    db.results[table] = { data: null, error: { code: '42703' } };
    expect(await syncPlanSchedules(U)).toBe(false);
    expect(db.rpc).toEqual([]);
  });
});

describe('reminder presses', () => {
  const press: PlanAction = { userId: U, action: 'done', source: 'gym', habitId: 'h', date: '2026-03-09', at: Date.now() };
  beforeEach(() => localStorage.clear());

  it('keeps one of each, per user, until applied or three days old', () => {
    enqueuePlanAction(press);
    enqueuePlanAction(press);
    enqueuePlanAction({ ...press, userId: 'other' });
    enqueuePlanAction({ ...press, date: '2026-03-01', at: Date.now() - 4 * 86_400_000 });
    expect(pendingPlanActions(U)).toEqual([press]);
    removePlanAction(press);
    expect(pendingPlanActions(U)).toEqual([]);
    expect(pendingPlanActions('other')).toHaveLength(1);
  });
});
