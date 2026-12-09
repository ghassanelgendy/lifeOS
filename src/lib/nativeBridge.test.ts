import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setupNotificationActionListeners, syncAllLocalNotifications } from './nativeBridge';
import { useUIStore } from '../stores/useUIStore';

const mocks = vi.hoisted(() => ({
  platform: { current: 'ios' },
  listener: { current: undefined as undefined | ((result: unknown) => Promise<void>) },
  queue: { current: [] as { op: any }[] },
  pending: { current: [] as { id: number; extra?: unknown }[] },
  schedule: vi.fn(),
  register: vi.fn(),
  cancel: vi.fn(),
}));

vi.mock('@capacitor/core', async (original) => ({
  ...(await original<typeof import('@capacitor/core')>()),
  Capacitor: { isNativePlatform: () => true, getPlatform: () => mocks.platform.current },
}));
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    addListener: (_event: string, cb: (result: unknown) => Promise<void>) => {
      mocks.listener.current = cb;
      return Promise.resolve({ remove: () => Promise.resolve() });
    },
    checkPermissions: () => Promise.resolve({ display: 'granted' }),
    getPending: () => Promise.resolve({ notifications: mocks.pending.current }),
    registerActionTypes: mocks.register,
    schedule: mocks.schedule,
    cancel: mocks.cancel,
  },
}));
vi.mock('./androidAuth', () => ({ isAndroidNative: () => mocks.platform.current === 'android' }));
vi.mock('../db/indexedDb', () => ({
  idbGetOfflineQueue: async () => [...mocks.queue.current],
  idbSetOfflineQueue: async (entries: never[]) => { mocks.queue.current = entries; },
}));
vi.mock('./logger', () => ({ addSystemLog: () => {} }));

interface Write { table: string; op: 'insert' | 'update'; values: Record<string, unknown> }

/** Just enough of the Supabase client: every read finds nothing, every write is recorded. */
function fakeSupabase() {
  const writes: Write[] = [];
  const failure = { current: null as { message: string } | null };
  const from = (table: string) => {
    let written = false;
    const query: Record<string, unknown> = {};
    const chain = () => query;
    Object.assign(query, {
      select: chain,
      eq: chain,
      insert: (values: Record<string, unknown>) => { written = true; writes.push({ table, op: 'insert', values }); return query; },
      update: (values: Record<string, unknown>) => { written = true; writes.push({ table, op: 'update', values }); return query; },
      maybeSingle: () => Promise.resolve({ data: written ? { id: `${table}-1` } : null, error: failure.current }),
      single: () => Promise.resolve({ data: written ? { id: `${table}-1` } : null, error: null }),
      then: (resolve: (v: unknown) => void) => resolve({ data: null, error: failure.current }),
    });
    return query;
  };
  return { writes, failure, client: { from, auth: { getSession: () => Promise.resolve({ data: { session: { user: { id: 'u1' } } } }) } } };
}

const queryClient = { invalidateQueries: vi.fn() };
const prayerExtra = { prayerName: 'Asr', date: '2026-12-05', prayerHabitId: 'p1', habitId: 'h1' };
const act = (actionId: string, extra: Record<string, unknown>) =>
  mocks.listener.current!({ actionId, notification: { id: 5, title: 't', body: 'b', extra } });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.platform.current = 'ios';
  mocks.pending.current = [];
  mocks.queue.current = [];
});

describe('prayer reminders', () => {
  it.each([['done', 'Prayed'], ['late', 'Late']])('writes a status the database accepts for "%s"', async (action, status) => {
    const db = fakeSupabase();
    setupNotificationActionListeners(db.client, queryClient);
    await act(action, prayerExtra);
    expect(db.writes.filter((w) => w.table === 'prayer_logs' && w.op === 'insert').map((w) => w.values.status)).toEqual([status]);
    // The habit branch must not run as well.
    expect(db.writes.filter((w) => w.table === 'habit_logs')).toEqual([
      expect.objectContaining({ op: 'insert', values: expect.objectContaining({ source: 'prayer' }) }),
    ]);
  });

  it('snoozes once', async () => {
    setupNotificationActionListeners(fakeSupabase().client, queryClient);
    await act('snooze5', prayerExtra);
    await vi.waitFor(() => expect(mocks.schedule).toHaveBeenCalled());
    expect(mocks.schedule).toHaveBeenCalledTimes(1);
  });

  it('handles skip actions on tasks, habits, and prayers', async () => {
    const db = fakeSupabase();
    setupNotificationActionListeners(db.client, queryClient);

    await act('skip', { taskId: 't-skip' });
    expect(db.writes.find((w) => w.table === 'tasks')?.values).toMatchObject({
      is_completed: true,
      is_wont_do: true,
    });

    await act('skip', { habitId: 'h-skip', date: '2026-12-05' });
    expect(db.writes.find((w) => w.table === 'habit_logs' && w.values.habit_id === 'h-skip')?.values).toMatchObject({
      completed: false,
      skipped: true,
    });

    await act('skip', prayerExtra);
    expect(db.writes.filter((w) => w.table === 'prayer_logs' && w.op === 'insert').map((w) => w.values.status)).toEqual([
      'Skipped',
    ]);
  });

  it('does not remind again for a prayer already logged', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 5, 0, 30) });
    const settings = [{ enabled: true, prayer_habit_id: 'p1', offset_minutes: 0, prayer_habit: { prayer_name: 'Asr', habit_id: 'h1' } }];
    const todayAsr = async (status: string) => {
      mocks.schedule.mockClear();
      await syncAllLocalNotifications([], [], [], settings, 30.04, 31.24, [], [{ prayer_habit_id: 'p1', status }]);
      return mocks.schedule.mock.calls[0][0].notifications.filter((n: { extra: { date: string } }) => n.extra.date === '2026-12-05').length;
    };
    expect(await todayAsr('Missed')).toBe(1);
    expect(await todayAsr('Prayed')).toBe(0);
    expect(await todayAsr('Late')).toBe(0);
    expect(await todayAsr('Skipped')).toBe(0);
    vi.useRealTimers();
  });
});

describe('snoozed reminders on iOS', () => {
  const tomorrow = () => new Date(Date.now() + 86_400_000);
  const task = (id: string, done = false) => ({
    id, title: id, is_completed: done, due_date: tomorrow().toLocaleDateString('en-CA'), due_time: '10:00',
  });

  it('survive a re-sync until their item is completed, and take their place in the budget', async () => {
    mocks.pending.current = [
      { id: 1, extra: { taskId: 'open', snoozed: true } },
      { id: 2, extra: JSON.stringify({ taskId: 'finished', snoozed: true }) },
      { id: 3, extra: { taskId: 'open' } },
    ];
    const tasks = [task('open'), task('finished', true), ...Array.from({ length: 80 }, (_, i) => task(`t${i}`))];
    await syncAllLocalNotifications(tasks, [], [], [], 0, 0);
    expect(mocks.cancel).toHaveBeenCalledWith({ notifications: [{ id: 2 }, { id: 3 }] });
    expect(mocks.schedule.mock.calls[0][0].notifications).toHaveLength(59);
  });

  it('are marked when snoozed', async () => {
    setupNotificationActionListeners(fakeSupabase().client, queryClient);
    await act('postpone', { taskId: 'a' });
    await vi.waitFor(() => expect(mocks.schedule).toHaveBeenCalled());
    expect(mocks.schedule.mock.calls[0][0].notifications[0].extra).toEqual({ taskId: 'a', snoozed: true });
  });
});

describe('"Done" on a reminder that cannot be saved', () => {
  it.each([
    ['a task', { taskId: 't1' }, ['tasks', 'update']],
    ['a habit', { habitId: 'h1', date: '2026-12-05' }, ['habit_logs', 'set']],
    ['a prayer', prayerExtra, ['prayer_logs', 'mark']],
  ])('queues %s instead of dropping it', async (_name, extra, [entity, op]) => {
    const db = fakeSupabase();
    db.failure.current = { message: 'TypeError: Failed to fetch' };
    setupNotificationActionListeners(db.client, queryClient);
    await act('done', extra);
    expect(mocks.queue.current.map((e) => [e.op.entity, e.op.op])).toEqual([[entity, op]]);
  });
});

describe('reminder language', () => {
  afterEach(() => useUIStore.setState({ language: 'en' }));

  const scheduled = async (title: string) => {
    const due = new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA');
    await syncAllLocalNotifications([{ id: 't', title, due_date: due, due_time: '10:00' }], [], [], [], 0, 0);
    const [{ title: heading, body }] = mocks.schedule.mock.calls.at(-1)![0].notifications;
    const buttons = mocks.register.mock.calls.at(-1)![0].types[0].actions.map((a: { title: string }) => a.title);
    return { heading, body, buttons };
  };

  it('follows the app, not the title', async () => {
    useUIStore.setState({ language: 'ar-EG' });
    expect(await scheduled('Pay rent')).toEqual({
      heading: 'فكّرني بالمهمة', body: 'يلا عشان وراك مهمة Pay rent', buttons: ['خلاص', 'فوّتها', 'أجّلها ساعة'],
    });
    useUIStore.setState({ language: 'en' });
    expect(await scheduled('ادفع الإيجار')).toEqual({
      heading: 'Task Reminder', body: 'Ready to tackle ادفع الإيجار', buttons: ['Done', 'Skip', 'Postpone 1h'],
    });
  });
});
