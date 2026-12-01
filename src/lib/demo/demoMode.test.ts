import { describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import {
  createDemoSession,
  DEMO_MODE,
  DEMO_STORAGE_KEY,
  DEMO_SUPABASE_URL,
  DEMO_USER_ID,
  isDemoModeEnabled,
  seedDemoSession,
} from './demoMode';
import { buildDemoFixtures, DEMO_REQUIRED_TABLES } from './demoFixtures';
import { createDemoBackend } from './demoBackend';

describe('isDemoModeEnabled (guard)', () => {
  it('is on only for android + VITE_DEMO_MODE=1 + debug build', () => {
    expect(isDemoModeEnabled({ MODE: 'android', VITE_DEMO_MODE: '1', VITE_ANDROID_BUILD_TYPE: 'debug' })).toBe(true);
  });

  it.each([
    ['web build', { MODE: 'production', VITE_DEMO_MODE: '1', VITE_ANDROID_BUILD_TYPE: 'debug' }],
    ['ios build', { MODE: 'ios', VITE_DEMO_MODE: '1', VITE_ANDROID_BUILD_TYPE: 'debug' }],
    ['desktop build', { MODE: 'desktop', VITE_DEMO_MODE: '1', VITE_ANDROID_BUILD_TYPE: 'debug' }],
    ['dev server', { MODE: 'development', VITE_DEMO_MODE: '1' }],
    ['android release', { MODE: 'android', VITE_DEMO_MODE: '1', VITE_ANDROID_BUILD_TYPE: 'release' }],
    ['android, build type unset', { MODE: 'android', VITE_DEMO_MODE: '1' }],
    ['normal android debug', { MODE: 'android', VITE_ANDROID_BUILD_TYPE: 'debug' }],
    ['flag not exactly 1', { MODE: 'android', VITE_DEMO_MODE: 'true', VITE_ANDROID_BUILD_TYPE: 'debug' }],
  ])('is off for %s', (_label, env) => {
    expect(isDemoModeEnabled(env)).toBe(false);
  });

  it('is off in the test (web) build', () => {
    expect(DEMO_MODE).toBe(false);
  });
});

describe('demo session', () => {
  it('is a long-lived session for the demo user with a decodable JWT', () => {
    const now = Date.UTC(2026, 0, 1);
    const s = createDemoSession(now);
    expect(s.user.id).toBe(DEMO_USER_ID);
    expect(s.expires_at! * 1000).toBeGreaterThan(now + 365 * 24 * 3600 * 1000);
    const payload = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    expect(payload.sub).toBe(DEMO_USER_ID);
    expect(payload.aal).toBe('aal1');
  });

  it('seeds storage under the demo storage key', () => {
    const store = new Map<string, string>();
    seedDemoSession({ setItem: (k, v) => void store.set(k, v) });
    expect(JSON.parse(store.get(DEMO_STORAGE_KEY)!).user.id).toBe(DEMO_USER_ID);
  });
});

describe('demo fixtures', () => {
  const now = new Date(2026, 10, 28, 12, 0, 0);
  const tables = buildDemoFixtures(now);

  it.each(DEMO_REQUIRED_TABLES)('has rows for %s, each with an id owned by the demo user', (name) => {
    const rows = tables[name];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(typeof row.id).toBe('string');
      expect(row.user_id).toBe(DEMO_USER_ID);
    }
  });

  it('uses unique ids across all tables', () => {
    const ids = Object.values(tables).flat().map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has the fields the screens read', () => {
    for (const t of tables.tasks) {
      expect(t).toMatchObject({ title: expect.any(String), priority: expect.any(String), recurrence: expect.any(String), is_completed: expect.any(Boolean) });
      expect(Array.isArray(t.tag_ids)).toBe(true);
    }
    const habitIds = new Set(tables.habits.map((h) => h.id));
    for (const l of tables.habit_logs) expect(habitIds.has(l.habit_id as string)).toBe(true);
    for (const tx of tables.transactions) {
      expect(['income', 'expense']).toContain(tx.type);
      expect(typeof tx.amount).toBe('number');
    }
    for (const s of tables.sleep_stages) {
      expect(['Core', 'Deep', 'REM', 'Awake']).toContain(s.stage);
      expect(Date.parse(s.ended_at as string)).toBeGreaterThan(Date.parse(s.started_at as string));
    }
    expect(tables.tasks.some((t) => t.due_date === '2026-11-28')).toBe(true);
    expect((tables.user_app_settings[0].settings as Record<string, unknown>).hasCompletedOnboarding).toBe(true);
  });
});

describe('demo backend via supabase-js', () => {
  const makeClient = () => {
    const backend = createDemoBackend(buildDemoFixtures(new Date(2026, 10, 28, 12)));
    const client = createClient(DEMO_SUPABASE_URL, 'demo-anon-key', {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: backend.fetch },
    });
    return { backend, client };
  };

  it('reads with filters, ordering and limits', async () => {
    const { client } = makeClient();
    const { data, error } = await client
      .from('tasks')
      .select('*')
      .eq('user_id', DEMO_USER_ID)
      .is('parent_id', null)
      .or('is_completed.eq.false,completed_at.gte.2026-11-01')
      .order('title', { ascending: true })
      .limit(3);
    expect(error).toBeNull();
    expect(data!.map((t) => t.title)).toEqual(['Buy groceries', 'Call the dentist', 'Draft project proposal']);

    const done = await client.from('tasks').select('*').not('completed_at', 'is', null);
    expect(done.data!.map((t) => t.title)).toEqual(['Morning run']);

    const inList = await client.from('habits').select('id').in('title', ['Meditate', 'Workout']);
    expect(inList.data).toHaveLength(2);
  });

  it('supports single, maybeSingle and counts', async () => {
    const { client } = makeClient();
    const one = await client.from('user_app_settings').select('settings').eq('user_id', DEMO_USER_ID).maybeSingle();
    expect(one.error).toBeNull();
    expect(one.data).toHaveProperty('settings');

    const none = await client.from('notes').select('*').eq('id', 'missing').maybeSingle();
    expect(none).toMatchObject({ data: null, error: null });

    const missing = await client.from('notes').select('*').eq('id', 'missing').single();
    expect(missing.error?.code).toBe('PGRST116');

    const count = await client.from('transactions').select('*', { count: 'exact', head: true });
    expect(count.count).toBe(5);
  });

  it('keeps inserts, updates, upserts and deletes in memory', async () => {
    const { client, backend } = makeClient();
    const ins = await client.from('tasks').insert({ title: 'New demo task', priority: 'low' }).select().single();
    expect(ins.data).toMatchObject({ title: 'New demo task', user_id: DEMO_USER_ID });

    const upd = await client.from('tasks').update({ is_completed: true }).eq('id', ins.data!.id).select().single();
    expect(upd.data!.is_completed).toBe(true);

    await client.from('user_app_settings').upsert({ user_id: DEMO_USER_ID, settings: { theme: 'dark' } }, { onConflict: 'user_id' });
    expect(backend.tables.user_app_settings).toHaveLength(1);
    expect(backend.tables.user_app_settings[0].settings).toEqual({ theme: 'dark' });

    await client.from('tasks').delete().eq('id', ins.data!.id);
    expect(backend.tables.tasks.find((t) => t.id === ins.data!.id)).toBeUndefined();
  });

  it('answers auth and unknown tables without the network', async () => {
    const { client } = makeClient();
    const empty = await client.from('no_such_table').select('*');
    expect(empty).toMatchObject({ data: [], error: null });

    await client.auth.setSession({ access_token: createDemoSession().access_token, refresh_token: 'demo-refresh-token' });
    const { data } = await client.auth.getUser();
    expect(data.user?.id).toBe(DEMO_USER_ID);
  });
});
