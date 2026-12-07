import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  channelForExtra,
  replaceableReminders,
  routeForExtra,
  snoozedExtra,
  withAndroidOptions,
} from './androidNotifications';

const mocks = vi.hoisted(() => ({
  android: { current: true },
  createChannel: vi.fn(),
  checkExact: vi.fn(),
}));

vi.mock('./androidAuth', () => ({ isAndroidNative: () => mocks.android.current }));
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: { createChannel: mocks.createChannel, checkExactNotificationSetting: mocks.checkExact },
}));

const reminder = (extra: Record<string, unknown>) => ({
  id: 1,
  title: 't',
  body: 'b',
  schedule: { at: new Date(2030, 0, 1) },
  sound: 'default',
  extra,
});

describe('androidNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.android.current = true;
    mocks.checkExact.mockResolvedValue({ exact_alarm: 'denied' });
  });

  it('picks a channel per reminder kind', () => {
    expect(channelForExtra({ taskId: 'a' })).toBe('tasks');
    expect(channelForExtra({ calendarEventId: 'e' })).toBe('tasks');
    expect(channelForExtra({ habitId: 'h' })).toBe('habits');
    expect(channelForExtra({ prayerName: 'Fajr', habitId: 'h' })).toBe('prayers');
    expect(channelForExtra(undefined)).toBe('tasks');
  });

  it('routes a tap to the matching screen', () => {
    expect(routeForExtra({ taskId: 'a' })).toBe('/tasks');
    expect(routeForExtra({ habitId: 'h' })).toBe('/habits');
    expect(routeForExtra({ prayerName: 'Asr' })).toBe('/habits');
    expect(routeForExtra({ calendarEventId: 'e' })).toBe('/calendar');
    expect(routeForExtra({ habitId: 'h', quranPage: 562, quranSurah: 67, targetRoute: 'quran' })).toBe(
      '/quran?page=562&surah=67&mode=reading&tab=reader',
    );
    expect(routeForExtra({})).toBe('/dashboard');
  });

  it('adds channels and alarm options, never asking for exact alarms it lacks', async () => {
    const [result] = await withAndroidOptions([reminder({ habitId: 'h' })]);
    expect(mocks.createChannel.mock.calls.map(([c]) => c.id)).toEqual(['tasks', 'habits', 'prayers', 'finance', 'health']);
    expect(result).toMatchObject({
      channelId: 'habits',
      smallIcon: 'ic_stat_lifeos',
      isExactNotification: false,
      schedule: { allowWhileIdle: true },
    });
    expect(result).not.toHaveProperty('sound');
  });

  it('uses exact alarms once allowed', async () => {
    mocks.checkExact.mockResolvedValue({ exact_alarm: 'granted' });
    const [result] = await withAndroidOptions([reminder({ taskId: 'a' })]);
    expect(result.isExactNotification).toBe(true);
  });

  it('keeps snoozed reminders through a re-sync', () => {
    const pending = [{ id: 1, extra: snoozedExtra({ taskId: 'a' }) }, { id: 2, extra: { taskId: 'b' } }];
    expect(replaceableReminders(pending).map((n) => n.id)).toEqual([2]);
  });

  it('changes nothing off the phone apps', async () => {
    mocks.android.current = false;
    const list = [reminder({ taskId: 'a' })];
    expect(await withAndroidOptions(list)).toBe(list);
    expect(mocks.createChannel).not.toHaveBeenCalled();
    const extra = { taskId: 'a' };
    expect(snoozedExtra(extra)).toBe(extra);
    const pending = [{ extra: { snoozed: true } }];
    expect(replaceableReminders(pending)).toBe(pending);
  });
});
