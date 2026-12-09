import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addToOfflineQueue, performNotificationAction, processOfflineQueue, queueState, writeHabitLog } from './offlineSync';

type Result = { data?: unknown; error?: { message: string; code?: string } | null };
const mocks = vi.hoisted(() => ({
  queue: { current: [] as { id: string; op: any }[] },
  /** Answers in call order; each call is recorded. */
  answers: [] as Result[],
  calls: [] as string[],
}));

vi.mock('../db/indexedDb', () => ({
  idbGetOfflineQueue: async () => [...mocks.queue.current],
  idbSetOfflineQueue: async (entries: never[]) => { mocks.queue.current = entries; },
}));
vi.mock('./supabase', () => ({
  supabase: {
    from: (table: string) => {
      const query: Record<string, unknown> = {};
      const answer = () => Promise.resolve({ data: null, error: null, ...mocks.answers.shift() });
      for (const name of ['select', 'eq']) query[name] = () => query;
      for (const name of ['insert', 'update', 'upsert', 'delete']) {
        query[name] = () => { mocks.calls.push(`${table}.${name}`); return query; };
      }
      query.single = answer;
      query.maybeSingle = answer;
      query.then = (resolve: (v: unknown) => void, reject: (e: unknown) => void) => answer().then(resolve, reject);
      return query;
    },
  },
}));

const log = (completed: boolean, date = '2026-12-05') => ({ habit_id: 'h1', date, completed, completed_at: null });
const set = (completed: boolean, date?: string) => queueState({ entity: 'habit_logs', op: 'set', payload: log(completed, date) });

beforeEach(() => {
  mocks.queue.current = [];
  mocks.answers.length = 0;
  mocks.calls.length = 0;
});

describe('offline queue', () => {
  it('keeps only the latest state of a habit on a date, also when queued at once', async () => {
    await Promise.all([set(true), set(false), set(true, '2026-12-04'), addToOfflineQueue({ entity: 'tags', op: 'create', payload: {} })]);
    expect(mocks.queue.current.map((e) => [e.op.entity, e.op.payload.date, e.op.payload.completed])).toEqual([
      ['habit_logs', '2026-12-05', false],
      ['habit_logs', '2026-12-04', true],
      ['tags', undefined, undefined],
    ]);
  });

  it('keeps a failed tick, drops one that can never be saved', async () => {
    await set(true);
    mocks.answers.push({ error: { message: 'Failed to fetch' } });
    expect(await processOfflineQueue()).toEqual({ processed: 0, failed: 1 });
    expect(mocks.queue.current).toHaveLength(1);
    mocks.answers.push({ data: null }, { error: { message: 'habit deleted', code: '23503' } });
    expect(await processOfflineQueue()).toEqual({ processed: 1, failed: 0 });
    expect(mocks.queue.current).toHaveLength(0);
  });

  it('does not lose a write queued during a drain, and drains once at a time', async () => {
    await set(true);
    mocks.answers.push({ data: null }, { data: { id: 'l1' } });
    const first = processOfflineQueue();
    const second = processOfflineQueue();
    expect(second).toBe(first);
    await set(true, '2026-12-01');
    await first;
    expect(mocks.calls).toEqual(['habit_logs.insert']);
    expect(mocks.queue.current.map((e) => e.op.payload.date)).toEqual(['2026-12-01']);
  });
});

describe('writeHabitLog', () => {
  it('treats a duplicate insert as another device winning, and reports no change', async () => {
    mocks.answers.push({ data: null }, { error: { message: 'dup', code: '23505' } }, { data: { id: 'l1', completed: true } }, { data: { id: 'l1' } });
    expect(await writeHabitLog(log(true))).toMatchObject({ changed: false, error: null });
    expect(mocks.calls).toEqual(['habit_logs.insert', 'habit_logs.update']);
  });

  it('reports a change only when it flips the state', async () => {
    mocks.answers.push({ data: { id: 'l1', completed: false } }, { data: { id: 'l1' } });
    expect((await writeHabitLog(log(true))).changed).toBe(true);
    mocks.answers.push({ data: { id: 'l1', completed: true } }, { data: { id: 'l1' } });
    expect((await writeHabitLog(log(true))).changed).toBe(false);
  });
});

describe('performNotificationAction', () => {
  it('uses atomic RPC when available and falls back to direct writes if RPC is missing', async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ error: null });
    const res1 = await performNotificationAction({ rpc }, { entity: 'task', action: 'skip', id: 't1' });
    expect(res1).toEqual({ queued: false });
    expect(rpc).toHaveBeenCalledWith('perform_notification_action', expect.objectContaining({
      p_entity: 'task',
      p_action: 'skip',
      p_id: 't1',
    }));

    const update = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
    const missingRpc = vi.fn().mockResolvedValue({ error: { code: 'PGRST202', message: 'perform_notification_action missing' } });
    const res2 = await performNotificationAction(
      { rpc: missingRpc, from: () => ({ update }) },
      { entity: 'task', action: 'done', id: 't2' },
    );
    expect(res2).toEqual({ queued: false });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ is_completed: true, is_wont_do: false }));
  });
});
