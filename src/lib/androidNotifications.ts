/**
 * Android notification channels and the Android-only fields of a local notification. Every export is
 * a pass-through on web, iOS and desktop, so shared scheduling code (nativeBridge.ts) can call it.
 */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { isAndroidNative } from './androidAuth';
import { reminderText } from './reminderText';

export type ReminderChannelId = 'tasks' | 'habits' | 'prayers' | 'finance' | 'health';

/**
 * Ids are permanent: Android keeps the user's settings per id. "finance" is also created natively
 * (FinanceNotifications.java) with the same name and description.
 */
export const REMINDER_CHANNELS: ReadonlyArray<{
  id: ReminderChannelId;
  name: string;
  description: string;
  /** 4 = pops up on screen, 3 = sound only. */
  importance: 3 | 4;
}> = [
  { id: 'tasks', name: 'Tasks and events', description: 'Task reminders and calendar events', importance: 4 },
  { id: 'habits', name: 'Habits', description: 'Habit and Quran wird reminders', importance: 3 },
  { id: 'prayers', name: 'Prayers', description: 'Prayer time alerts', importance: 4 },
  { id: 'finance', name: 'Finance', description: 'Bank messages waiting to be added', importance: 3 },
  { id: 'health', name: 'Gym, meals and fasting', description: 'Reminders from your health plan', importance: 3 },
];

export type NotificationExtra = Record<string, unknown>;

/** Which channel a reminder belongs to, from the `extra` that syncAllLocalNotifications sets. */
export function channelForExtra(extra: NotificationExtra | undefined): ReminderChannelId {
  if (extra?.planSource) return 'health';
  if (extra?.prayerName) return 'prayers';
  if (extra?.habitId) return 'habits';
  return 'tasks';
}

/** The screen a tapped reminder opens. */
export function routeForExtra(extra: NotificationExtra | undefined): string {
  if (!extra) return '/dashboard';
  if (extra.planSource) return '/health';
  if (extra.quranPage || extra.targetRoute === 'quran') {
    const params = new URLSearchParams({
      page: String(extra.quranPage || 1),
      surah: String(extra.quranSurah || 1),
      mode: String(extra.quranMode || 'reading'),
      tab: 'reader',
    });
    return `/quran?${params}`;
  }
  if (extra.taskId) return '/tasks';
  if (extra.habitId || extra.prayerName) return '/habits';
  if (extra.calendarEventId) return '/calendar';
  return '/dashboard';
}

/** Creating a channel that exists changes nothing the user set, so this is safe to repeat. */
export async function ensureReminderChannels(): Promise<void> {
  if (!isAndroidNative()) return;
  for (const channel of REMINDER_CHANNELS) {
    // Lock screen shows that there is a reminder, not its text (visibility 0 = private).
    // Android lets the name and description be updated, so they follow the app language.
    await LocalNotifications.createChannel({
      ...channel,
      name: reminderText(`${channel.id}Channel`),
      description: reminderText(`${channel.id}ChannelInfo`),
      visibility: 0,
      vibration: true,
    });
  }
}

/** False when "Alarms & reminders" is off (the Android 14+ default): reminders may then be late. */
export async function exactAlarmsAllowed(): Promise<boolean> {
  try {
    return (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted';
  } catch {
    return false;
  }
}

/**
 * Adds channel, icon and alarm options on Android. `isExactNotification` must follow the current
 * setting: left at its default, every schedule() without the permission opens a system screen.
 */
export async function withAndroidOptions(
  notifications: LocalNotificationSchema[],
): Promise<LocalNotificationSchema[]> {
  if (!isAndroidNative()) return notifications;
  await ensureReminderChannels();
  const exact = await exactAlarmsAllowed();
  return notifications.map(({ sound: _sound, ...notification }) => ({
    ...notification,
    channelId: notification.channelId ?? channelForExtra(notification.extra),
    smallIcon: 'ic_stat_lifeos',
    isExactNotification: exact,
    ...(notification.schedule ? { schedule: { ...notification.schedule, allowWhileIdle: true } } : {}),
  }));
}

const phoneApp = () => isAndroidNative() || Capacitor.getPlatform() === 'ios';

/** A pending reminder's `extra`; iOS may hand it back as a JSON string. */
export function pendingExtra(notification: { extra?: unknown }): NotificationExtra {
  const raw = notification.extra;
  if (typeof raw !== 'string') return (raw as NotificationExtra | undefined) ?? {};
  try {
    return JSON.parse(raw) as NotificationExtra;
  } catch {
    return {};
  }
}

/** Marks a snoozed reminder so the next re-sync leaves it pending (phone apps). */
export function snoozedExtra(extra: NotificationExtra | undefined): NotificationExtra | undefined {
  return phoneApp() ? { ...extra, snoozed: true } : extra;
}

/**
 * Pending reminders a re-sync replaces. Snoozes the user asked for survive it, unless `done` says
 * their item has been dealt with since.
 */
export function replaceableReminders<T extends { extra?: unknown }>(
  pending: T[],
  done: (extra: NotificationExtra) => boolean = () => false,
): T[] {
  if (!phoneApp()) return pending;
  return pending.filter((n) => {
    const extra = pendingExtra(n);
    return !extra.snoozed || done(extra);
  });
}
