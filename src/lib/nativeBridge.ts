import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { App } from '@capacitor/app';
import { Keyboard, KeyboardStyle } from '@capacitor/keyboard';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Share } from '@capacitor/share';
import { Badge } from '@capawesome/capacitor-badge';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Coordinates, CalculationMethod, PrayerTimes, Madhab } from 'adhan';
import { addSystemLog } from './logger';
import { useUIStore } from '../stores/useUIStore';
import { planSourceOf } from './planHabits';
import { buildPlanReminders, planReminderSettled } from './planReminders';
import { enqueuePlanAction } from './planActions';
import { announceReminderChange, remindersOff } from './reminderSwitch';
import { reminderLanguage, reminderText, type ReminderTextKey } from './reminderText';
import { isOnline, isPermanentError, performNotificationAction, queueState, writePrayerDone } from './offlineSync';
import { allocateBudget, REMINDER_FLOORS, reminderBudget } from './notificationBudget';
import { isPrayerStatusComplete } from './prayerStatus';
import { systemHapticsEnabled } from './haptics';
import { DEMO_MODE } from './demo/demoMode';
import { isAndroidNative } from './androidAuth';
import { LifeOSAndroidBridge, buildNativeBridgeConfig, shouldUseNativeAuthStorage, type AndroidLockscreenReminder } from './androidNativeSession';
import { LifeOSIosBridge } from './iosNativeSession';
import { getCurrentWirdInfo, advanceWirdOnHabitComplete } from '../../lib/quran-memorizer/src/services/quranData';
import { ensureReminderChannels, REMINDER_CHANNELS, replaceableReminders, routeForExtra, snoozedExtra, withAndroidOptions } from './androidNotifications';

export { ensureReminderChannels as ensureAndroidNotificationChannels, REMINDER_CHANNELS as ANDROID_NOTIFICATION_CHANNELS };

export type HapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'selection';

// Trigger device haptics
export async function triggerHaptics(style: HapticStyle = 'medium') {
  if (!Capacitor.isNativePlatform()) return;
  // Android: respect the system "Touch feedback" setting. Always true on other platforms.
  if (!systemHapticsEnabled()) return;
  try {
    if (style === 'selection') {
      await Haptics.selectionStart?.();
      await Haptics.selectionChanged();
      await Haptics.selectionEnd?.();
    } else if (style === 'success') {
      await Haptics.notification({ type: NotificationType.Success });
    } else if (style === 'error') {
      await Haptics.notification({ type: NotificationType.Error });
    } else {
      const impactStyle = style === 'light' ? ImpactStyle.Light : style === 'heavy' ? ImpactStyle.Heavy : ImpactStyle.Medium;
      await Haptics.impact({ style: impactStyle });
    }
  } catch (e) {
    if (Capacitor.getPlatform() === 'android') {
      try {
        const duration = style === 'light' || style === 'selection' ? 12 : style === 'heavy' || style === 'error' ? 35 : 22;
        await Haptics.vibrate({ duration });
        return;
      } catch {
        // Ignore fallback failure
      }
    }
    console.error('Haptics failed', e);
  }
}

// Deep Linking Handler Setup
export function setupDeepLinkListener(onDeepLink: (url: string) => void) {
  if (!Capacitor.isNativePlatform()) return;
  App.addListener('appUrlOpen', (event) => {
    onDeepLink(event.url);
  });
}

// Share content using iOS Native Share Sheet
export async function shareContent(title: string, text: string, url?: string) {
  if (!Capacitor.isNativePlatform()) {
    if (navigator.share) {
      await navigator.share({ title, text, url });
    } else {
      alert("Sharing is not supported on this browser.");
    }
    return;
  }
  try {
    await Share.share({ title, text, url, dialogTitle: title });
  } catch (e) {
    console.error('Share failed', e);
  }
}

// Sync native status bar color and keyboard appearance with app theme
export async function syncStatusBar(theme: 'light' | 'dark') {
  if (!Capacitor.isNativePlatform()) return;
  try {
    // Style.Dark: light text (for dark backgrounds)
    // Style.Light: dark text (for light backgrounds)
    await StatusBar.setStyle({
      style: theme === 'dark' ? Style.Dark : Style.Light,
    });
    try {
      await Keyboard.setStyle({
        style: theme === 'dark' ? KeyboardStyle.Dark : KeyboardStyle.Light,
      });
    } catch {
      // Non-fatal if platform or version doesn't support Keyboard.setStyle
    }
  } catch (e) {
    console.error('Status bar sync failed', e);
  }
}

// Global initialization for premium iOS native experience
export async function initializeNativeApp() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    addSystemLog('initializeNativeApp: Starting native app initialization', 'info');
    // 1. Hide Keyboard Accessory Bar (prevents the gray 'prev/next/done' bar on iOS)
    try {
      await Keyboard.setAccessoryBarVisible({ isVisible: false });
    } catch {
      // Non-fatal: plugin may not be available on all configurations
    }

    // Android asks on its permissions screen (/permissions), never unprompted at startup.
    if (Capacitor.getPlatform() !== 'android') {
      // 2. Request Badge permissions and clear badge count
      const badgePermissions = await Badge.checkPermissions();
      if (badgePermissions.display !== 'granted') {
        await Badge.requestPermissions();
      }
      await Badge.clear();

      // 3. Request Local Notifications permission once at startup
      const notifPermissions = await LocalNotifications.checkPermissions();
      addSystemLog(`initializeNativeApp: checkPermissions display = ${notifPermissions.display}`, 'info');
      if (notifPermissions.display !== 'granted') {
        const req = await LocalNotifications.requestPermissions();
        addSystemLog(`initializeNativeApp: requestPermissions display = ${req.display}`, 'info');
        // Reminders skipped while the permission was missing are scheduled now.
        if (req.display === 'granted') announceReminderChange();
      }
    }

    // 4. Register notification action types — also called standalone at module load
    await registerNotificationActionTypes();

    // 5. Hide splash screen after app is fully loaded
    await SplashScreen.hide();
  } catch (e: any) {
    addSystemLog(`initializeNativeApp failed: ${e?.message || e}`, 'error');
    console.error('Native initialization failed', e);
  }
}

// Helper to convert string UUIDs/keys to unique numbers for notification IDs
function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash | 0);
}

import { format } from 'date-fns';

function generateEventInstances(event: any, daysAhead = 7): Date[] {
  const instances: Date[] = [];
  const start = new Date(event.start_time);
  if (Number.isNaN(start.getTime())) return [];

  const now = new Date();
  const endLimit = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);

  if (!event.recurrence || event.recurrence === 'none') {
    if (start >= now && start <= endLimit) {
      instances.push(start);
    }
    return instances;
  }

  for (let i = 0; i <= daysAhead; i++) {
    const candidateDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (event.recurrence_end) {
      const recEnd = new Date(event.recurrence_end);
      recEnd.setHours(23, 59, 59, 999);
      if (candidateDate > recEnd) continue;
    }

    const candidateTime = new Date(
      candidateDate.getFullYear(),
      candidateDate.getMonth(),
      candidateDate.getDate(),
      start.getHours(),
      start.getMinutes(),
      start.getSeconds()
    );

    if (candidateTime < now || candidateTime > endLimit) continue;

    if (event.recurrence === 'daily') {
      instances.push(candidateTime);
    } else if (event.recurrence === 'weekly') {
      if (candidateTime.getDay() === start.getDay()) {
        instances.push(candidateTime);
      }
    } else if (event.recurrence.startsWith('weekly:')) {
      const daysStr = event.recurrence.split(':')[1];
      const days = daysStr.split(',').map(Number);
      if (days.includes(candidateTime.getDay())) {
        instances.push(candidateTime);
      }
    } else if (event.recurrence === 'monthly') {
      if (candidateTime.getDate() === start.getDate()) {
        instances.push(candidateTime);
      }
    }
  }
  return instances;
}

function isHabitScheduledForDate(habit: any, date: Date): boolean {
  if (habit.frequency === 'Daily') return true;
  const weekDays = habit.week_days ?? [];
  if (weekDays.length === 0) return false;
  const day = date.getDay();
  return weekDays.some((d: any) => Number(d) === day);
}

function parseTimeToMinutes(time: string): number {
  const parts = time.split(':');
  const h = Number(parts[0] || 0);
  const m = Number(parts[1] || 0);
  return h * 60 + m;
}

function isInQuietHours(date: Date, quietStart?: string | null, quietEnd?: string | null): boolean {
  if (!quietStart || !quietEnd) return false;
  const h = date.getHours();
  const m = date.getMinutes();
  const minuteOfDay = h * 60 + m;

  const start = parseTimeToMinutes(quietStart);
  const end = parseTimeToMinutes(quietEnd);

  if (start === end) return false;
  if (start < end) return minuteOfDay >= start && minuteOfDay < end;
  return minuteOfDay >= start || minuteOfDay < end;
}

// Automatically sync tasks, habits, events, and prayers to native iOS/Android Local Notifications
// Automatically sync tasks, habits, events, and prayers to native iOS/Android Local Notifications
export async function syncAllLocalNotifications(
  tasks: any[],
  habits: any[],
  events: any[],
  prayerSettings: any[],
  lat: number,
  lng: number,
  todayHabitLogs: any[] = [],
  todayPrayerLogs: any[] = [],
  habitAverages: Record<string, number> = {}
) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const hasPermission = await LocalNotifications.checkPermissions();
    if (hasPermission.display !== 'granted') {
      addSystemLog(`syncAllLocalNotifications: Notification permission not granted (status = ${hasPermission.display}). Skipping sync.`, 'warn');
      console.warn('[LocalNotifications] Permission not granted – skipping sync');
      return;
    }

    // The user switched reminders off: leave nothing pending and schedule nothing.
    if (remindersOff()) {
      await cancelAllReminders();
      return;
    }

    const pending = await LocalNotifications.getPending();
    const now = new Date();
    const nowMs = now.getTime();
    const endLimit = new Date(nowMs + 7 * 24 * 60 * 60 * 1000);
    const todayStr = format(now, 'yyyy-MM-dd');

    interface Reminder {
      id: number;
      title: string;
      body: string;
      at: Date;
      extra?: Record<string, any>;
      actionTypeId?: string;
    }

    // Wording follows the app language, never the language of the item's title.
    const language = reminderLanguage();
    const isAr = language !== 'en';
    const say = (key: ReminderTextKey, value?: string) => reminderText(key, value, language);
    // The action buttons carry text too: registering again picks up a language change.
    await registerNotificationActionTypes();
    if (Capacitor.getPlatform() === 'ios' && typeof LifeOSIosBridge?.syncActionLabels === 'function') {
      void LifeOSIosBridge.syncActionLabels({
        done: say('done'),
        skip: say('skip'),
        postpone: say('postpone'),
        snooze5: say('snooze5'),
      }).catch(() => undefined);
    }

    // 1. Sync Tasks (how many of each kind are scheduled is decided at the end)
    // Helper: parse "YYYY-MM-DD" + "HH:MM" into a safe local Date
    function taskTriggerDate(due_date: string, due_time?: string | null, early_reminder_minutes?: number | null): Date {
      const [y, mo, d] = due_date.split('T')[0].split('-').map(Number);
      let h = 9, m = 0; // default to 9am if no specific time
      if (due_time && /^\d{1,2}:\d{2}(:\d{2})?$/.test(due_time)) {
        const [th, tm] = due_time.split(':').map(Number);
        h = th; m = tm;
      }
      const date = new Date(y, mo - 1, d, h, m, 0);
      if (early_reminder_minutes) {
        date.setTime(date.getTime() - early_reminder_minutes * 60000);
      }
      return date;
    }

    const taskReminders = tasks
      .filter((task) => {
        if (task.is_completed || task.is_wont_do) return false;
        // Default reminders to true if task has due_time
        const isReminderEnabled = task.reminders_enabled || !!task.due_time;
        if (!task.due_date || !isReminderEnabled) return false;
        const triggerAt = taskTriggerDate(task.due_date, task.due_time, task.early_reminder_minutes);
        return triggerAt.getTime() > nowMs;
      })
      .map((task) => {
        return {
          id: hashCode('task-' + task.id),
          title: say('taskTitle'),
          body: say('taskBody', task.title),
          at: taskTriggerDate(task.due_date, task.due_time, task.early_reminder_minutes),
          extra: { taskId: task.id } as Record<string, any>,
          actionTypeId: 'task-actions'
        };
      });

    // 2. Sync Habits
    // Plan habits have their own reminders (buildPlanReminders).
    const activeHabits = habits.filter(h => h.notify_enabled && !h.is_archived && h.habit_type !== 'detox' && !planSourceOf(h));
    const habitReminders: Reminder[] = [];

    for (let i = 0; i <= 7; i++) {
      const targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const dateString = format(targetDate, 'yyyy-MM-dd');

      for (const habit of activeHabits) {
        if (!isHabitScheduledForDate(habit, targetDate)) continue;

        // Skip scheduling if it's already completed or skipped today
        const isSettledToday = todayHabitLogs.some(
          (log) => log.habit_id === habit.id && (log.completed === true || log.skipped === true)
        );
        if (isSettledToday && dateString === todayStr) continue;

        let h = 9, m = 0;
        const rawTime = habit.notify_time || habit.time;
        if (rawTime) {
          const [th, tm] = rawTime.split(':').map(Number);
          if (!Number.isNaN(th) && !Number.isNaN(tm)) {
            h = th;
            m = tm;
          }
        } else if (habitAverages && typeof habitAverages[habit.id] === 'number') {
          const avgMinutes = habitAverages[habit.id];
          h = Math.floor(avgMinutes / 60);
          m = avgMinutes % 60;
        }
        const triggerAt = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), h, m, 0);

        if (triggerAt.getTime() > nowMs && triggerAt.getTime() <= endLimit.getTime()) {
          const isMulk = /المُ?لك|mulk/i.test(habit.title) || /المُ?لك|mulk/i.test(habit.description ?? '');
          const isKahf = /الكهف|kahf/i.test(habit.title) || /الكهف|kahf/i.test(habit.description ?? '');
          const titleIsMem = !isMulk && !isKahf && /memoriz|حفظ|تحفيظ|تسميع|تثبيت/i.test(habit.title);
          const titleIsRead = !isMulk && !isKahf && /read|تلاوة|قراءة|ورد/i.test(habit.title);
          // Title-based reading/memorization takes precedence over habit_type so a
          // reading-wird habit (e.g. الورد اليومي) is never treated as memorization.
          const isMemHabit = titleIsMem || (!titleIsRead && !titleIsMem && habit.habit_type === 'quran_memorization');
          const isReadHabit = titleIsRead || (!titleIsMem && !titleIsRead && habit.habit_type === 'quran_reading');
          const isQuranHabit = isMulk || isKahf || isMemHabit || isReadHabit || /quran|قران|قرآن|قراٰن/i.test(habit.title);

          let notifTitle = say('habitTitle', habit.title);
          let notifBody = say('habitBody', habit.title);
          let notifExtra: Record<string, any> = { habitId: habit.id, date: dateString };

          if (isMulk) {
            notifTitle = isAr ? 'سورة الملك' : 'Surah Al-Mulk';
            notifBody = isAr
              ? 'حان وقت قراءة سورة الملك (المنجية من عذاب القبر) • صفحة 562'
              : 'Time to read Surah Al-Mulk • Page 562';
            notifExtra = {
              ...notifExtra,
              quranPage: 562,
              quranSurah: 67,
              quranAyah: 1,
              quranMode: 'reading',
              targetRoute: 'quran',
            };
          } else if (isKahf) {
            notifTitle = isAr ? 'سورة الكهف' : 'Surah Al-Kahf';
            notifBody = isAr
              ? 'نور ما بين الجمعتين — حان وقت قراءة سورة الكهف • صفحة 293'
              : 'Time to read Surah Al-Kahf • Page 293';
            notifExtra = {
              ...notifExtra,
              quranPage: 293,
              quranSurah: 18,
              quranAyah: 1,
              quranMode: 'reading',
              targetRoute: 'quran',
            };
          } else if (isQuranHabit) {
            const wird = getCurrentWirdInfo();
            if (isReadHabit && !isMemHabit) {
              notifTitle = isAr ? 'ورد تلاوة القرآن الكريم' : 'Quran Reading';
              notifBody = isAr
                ? `حان وقت ورد التلاوة — سورة ${wird.reading.surahName} (الآية ${wird.reading.ayahNumber}) • صفحة ${wird.reading.page}`
                : `Time for Quran Reading — Surah ${wird.reading.surahName} (Ayah ${wird.reading.ayahNumber}) • Page ${wird.reading.page}`;
              notifExtra = {
                ...notifExtra,
                quranPage: wird.reading.page,
                quranSurah: wird.reading.surahId,
                quranAyah: wird.reading.ayahNumber,
                quranMode: 'reading',
                targetRoute: 'quran',
              };
            } else {
              notifTitle = isAr ? 'ورد حفظ القرآن الكريم' : 'Quran Memorization';
              notifBody = isAr
                ? `حان وقت ورد الحفظ — سورة ${wird.memorization.surahName} (الآية ${wird.memorization.ayahNumber}) • صفحة ${wird.memorization.page}`
                : `Time for Quran Memorization — Surah ${wird.memorization.surahName} (Ayah ${wird.memorization.ayahNumber}) • Page ${wird.memorization.page}`;
              notifExtra = {
                ...notifExtra,
                quranPage: wird.memorization.page,
                quranSurah: wird.memorization.surahId,
                quranAyah: wird.memorization.ayahNumber,
                quranMode: 'memorization',
                targetRoute: 'quran',
              };
            }
          }

          habitReminders.push({
            id: hashCode(`habit-${habit.id}-${dateString}`),
            title: notifTitle,
            body: notifBody,
            at: triggerAt,
            extra: notifExtra,
            actionTypeId: 'habit-actions'
          });
        }
      }
    }
    // 3. Sync Calendar Events
    const eventReminders: Reminder[] = [];
    for (const event of events) {
      const instances = generateEventInstances(event, 7);
      for (const start of instances) {
        if (start.getTime() > nowMs) {
          const isQuranEvent = /sheikh|حفظ|قران|قرآن|تسميع|تحفيظ|تثبيت|شيخ|tahfez|quran|halqah|حلقة/i.test(event.title) || event.category === 'quran' || event.type === 'quran';

          let notifTitle = say('eventTitle', event.title);
          let notifBody = say('eventBody', event.title);
          let notifExtra: Record<string, any> = { calendarEventId: event.id };

          if (isQuranEvent) {
            const wird = getCurrentWirdInfo();
            notifTitle = isAr ? `موعد ${event.title}` : `${event.title}`;
            notifBody = isAr
              ? `حان موعد الجلسة والتسميع — موضع الحفظ صفحة ${wird.memorization.page} (سورة ${wird.memorization.surahName})`
              : `${event.title} is starting, memorization page ${wird.memorization.page} (${wird.memorization.surahName})`;
            notifExtra = {
              ...notifExtra,
              quranPage: wird.memorization.page,
              quranSurah: wird.memorization.surahId,
              quranMode: 'memorization',
              targetRoute: 'quran',
            };
          }

          eventReminders.push({
            id: hashCode(`event-${event.id}-${start.toISOString()}`),
            title: notifTitle,
            body: notifBody,
            at: start,
            extra: notifExtra
          });
        }
      }
    }
    // 4. Sync Prayer Alerts
    const prayerAlerts: Reminder[] = [];
    const enabledSettings = prayerSettings.filter(s => s.enabled);

    if (enabledSettings.length > 0 && lat && lng) {
      const coords = new Coordinates(lat, lng);
      const params = CalculationMethod.MuslimWorldLeague();
      params.madhab = Madhab.Shafi;

      for (let i = 0; i <= 7; i++) {
        const targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
        const dateString = format(targetDate, 'yyyy-MM-dd');

        try {
          const times = new PrayerTimes(coords, targetDate, params);
          const dailyPrayers = [
            { name: 'Fajr', time: times.fajr },
            { name: 'Dhuhr', time: times.dhuhr },
            { name: 'Asr', time: times.asr },
            { name: 'Maghrib', time: times.maghrib },
            { name: 'Isha', time: times.isha },
          ];

          for (const prayer of dailyPrayers) {
            const setting = enabledSettings.find(s => s.prayer_habit?.prayer_name === prayer.name);
            if (!setting) continue;

            const baseTime = prayer.time;
            if (!baseTime) continue;

            const triggerAt = new Date(baseTime.getTime() + (setting.offset_minutes || 0) * 60000);

            if (isInQuietHours(triggerAt, setting.quiet_hours_start, setting.quiet_hours_end)) continue;

            // Skip scheduling if this prayer was already completed or skipped today
            const isSettledToday = todayPrayerLogs.some(
              (log) => log.prayer_habit_id === setting.prayer_habit_id && (isPrayerStatusComplete(log.status) || log.status === 'Skipped')
            );
            if (isSettledToday && dateString === todayStr) continue;

            if (triggerAt.getTime() > nowMs && triggerAt.getTime() <= endLimit.getTime()) {
              prayerAlerts.push({
                id: hashCode(`prayer-${prayer.name}-${dateString}`),
                title: say('prayerTitle', say(prayer.name as ReminderTextKey)),
                body: say('prayerBody', say(prayer.name as ReminderTextKey)),
                at: triggerAt,
                extra: {
                  prayerName: prayer.name,
                  date: dateString,
                  prayerHabitId: setting.prayer_habit_id,
                  habitId: setting.prayer_habit?.habit_id
                },
                actionTypeId: 'prayer-actions'
              });
            }
          }
        } catch { }
      }
    }
    // 5. Gym, meals and fasting
    const planAlerts = buildPlanReminders({
      habits,
      logs: todayHabitLogs,
      now,
      privacy: useUIStore.getState().privacyMode,
      lang: language,
    });

    // A snooze whose item has been completed since must not fire.
    const isDone = (extra: Record<string, unknown>) => {
      if (extra.restTimer) return false;
      if (extra.planSource) return planReminderSettled(extra, habits, todayHabitLogs, todayStr);
      if (extra.taskId) return tasks.some((t) => t.id === extra.taskId && (t.is_completed || t.is_wont_do));
      if (extra.date !== todayStr) return false;
      if (extra.prayerName) {
        return todayPrayerLogs.some((l) => l.prayer_habit_id === extra.prayerHabitId && (isPrayerStatusComplete(l.status) || l.status === 'Skipped'));
      }
      return todayHabitLogs.some((l) => l.habit_id === extra.habitId && (l.completed === true || l.skipped === true));
    };

    // Clear all pending notifications first to prevent stale dates/rescheduling bugs
    const stale = replaceableReminders(pending.notifications, isDone);
    const finalUpcoming = allocateBudget(
      { tasks: taskReminders, habits: habitReminders, health: planAlerts, events: eventReminders, prayers: prayerAlerts },
      REMINDER_FLOORS,
      reminderBudget(Capacitor.getPlatform(), pending.notifications.length - stale.length),
    );
    if (stale.length > 0) {
      const idsToCancel = stale.map((n) => ({ id: n.id }));
      await LocalNotifications.cancel({ notifications: idsToCancel });
    }

    let capacitorUpcoming = finalUpcoming;
    if (isAndroidNative() && typeof LifeOSAndroidBridge?.syncLockscreenReminders === 'function') {
      const lockscreenReminders: AndroidLockscreenReminder[] = [];
      const remaining: typeof finalUpcoming = [];
      for (const n of finalUpcoming) {
        if (n.actionTypeId === 'task-actions' && n.extra?.taskId) {
          lockscreenReminders.push({
            id: n.id,
            entity: 'task',
            entityId: String(n.extra.taskId),
            title: n.title,
            body: n.body,
            channelId: 'tasks',
            triggerAtMs: n.at.getTime(),
            route: routeForExtra(n.extra),
          });
        } else if (n.actionTypeId === 'habit-actions' && n.extra?.habitId) {
          lockscreenReminders.push({
            id: n.id,
            entity: 'habit',
            entityId: String(n.extra.habitId),
            date: String(n.extra.date ?? todayStr),
            title: n.title,
            body: n.body,
            channelId: 'habits',
            triggerAtMs: n.at.getTime(),
            route: routeForExtra(n.extra),
          });
        } else if (n.actionTypeId === 'prayer-actions' && n.extra?.prayerHabitId) {
          lockscreenReminders.push({
            id: n.id,
            entity: 'prayer',
            entityId: String(n.extra.prayerHabitId),
            habitId: n.extra.habitId ? String(n.extra.habitId) : undefined,
            date: String(n.extra.date ?? todayStr),
            title: n.title,
            body: n.body,
            channelId: 'prayers',
            triggerAtMs: n.at.getTime(),
            route: routeForExtra(n.extra),
          });
        } else {
          remaining.push(n);
        }
      }
      try {
        await LifeOSAndroidBridge.syncLockscreenReminders({
          reminders: lockscreenReminders,
          labels: {
            done: say('done'),
            skip: say('skip'),
            postpone: say('postpone'),
            snooze5: say('snooze5'),
          },
          privacyPrivate: useUIStore.getState().privacyMode,
        });
        capacitorUpcoming = remaining;
      } catch {
        // Fallback to LocalNotifications if native lockscreen scheduler is unavailable
        capacitorUpcoming = finalUpcoming;
      }
    }

    if (capacitorUpcoming.length > 0) {
      await LocalNotifications.schedule({
        notifications: await withAndroidOptions(capacitorUpcoming.map((n) => ({
          id: n.id,
          title: n.title,
          body: n.body,
          schedule: { at: n.at },
          extra: n.extra,
          sound: 'default',
          ...(n.actionTypeId ? { actionTypeId: n.actionTypeId } : {})
        })))
      });
      addSystemLog(`syncAllLocalNotifications: Successfully scheduled ${finalUpcoming.length} notifications (cleared ${pending.notifications.length} old ones)`, 'info');
      console.log(`[LocalNotifications] Synced ${finalUpcoming.length} active reminders`);
    } else {
      addSystemLog(`syncAllLocalNotifications: Synced ${finalUpcoming.length} lockscreen notifications (cleared ${pending.notifications.length} old ones)`, 'info');
    }
  } catch (e: any) {
    addSystemLog(`syncAllLocalNotifications failed: ${e?.message || e}`, 'error');
    console.error('[LocalNotifications] Sync failed:', e);
  }
}

/** Cancels every pending local notification, snoozes included. */
export async function cancelAllReminders(): Promise<void> {
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length > 0) {
    await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
  }
  if (isAndroidNative() && typeof LifeOSAndroidBridge?.clearLockscreenReminders === 'function') {
    await LifeOSAndroidBridge.clearLockscreenReminders().catch(() => undefined);
  }
}

// Send a test notification in 5 seconds — verifies local notifications are working
export async function sendTestNotification(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    alert('Local notifications only work in the native iOS/Android app.');
    return;
  }
  try {
    addSystemLog('sendTestNotification: Starting test notification trigger', 'info');
    const perms = await LocalNotifications.checkPermissions();
    if (perms.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      addSystemLog(`sendTestNotification: requestPermissions status = ${req.display}`, 'info');
    }
    const fireAt = new Date(Date.now() + 5000);
    addSystemLog(`sendTestNotification: Scheduling test notification for ${fireAt.toISOString()}`, 'info');
    await LocalNotifications.schedule({
      notifications: await withAndroidOptions([{
        id: 999999,
        title: reminderText('testTitle'),
        body: reminderText('testBody'),
        schedule: { at: fireAt },
        sound: 'default'
      }])
    });
    addSystemLog('sendTestNotification: Scheduled successfully', 'info');
  } catch (e: any) {
    addSystemLog(`sendTestNotification failed: ${e?.message || e}`, 'error');
    console.error('Test notification failed', e);
  }
}

// Helper: reschedule a notification N minutes later (used for Postpone/Snooze actions)
export async function rescheduleNotificationSnooze(
  id: number,
  minutes: number,
  title: string,
  body: string,
  actionTypeId?: string,
  extra?: Record<string, any>
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    addSystemLog(`rescheduleNotificationSnooze: Snoozing notif id = ${id} by ${minutes} minutes`, 'info');
    const at = new Date(Date.now() + minutes * 60000);
    const savedExtra = snoozedExtra(extra);
    await LocalNotifications.schedule({
      notifications: await withAndroidOptions([{
        id,
        title,
        body,
        schedule: { at },
        sound: 'default',
        ...(actionTypeId ? { actionTypeId } : {}),
        ...(savedExtra ? { extra: savedExtra } : {})
      }])
    });
  } catch (e: any) {
    addSystemLog(`rescheduleNotificationSnooze failed: ${e?.message || e}`, 'error');
    console.error('[LocalNotifications] Snooze failed:', e);
  }
}

/**
 * A "Done" pressed on a reminder: send it now, or keep it in the offline queue when it cannot be
 * sent. Only a row the database will never accept is given up.
 */
async function sendOrQueue(
  send: () => PromiseLike<{ error: unknown }>,
  queue: () => Promise<void>,
): Promise<void> {
  let failure: unknown = null;
  try {
    failure = isOnline() ? (await send()).error : new Error('offline');
  } catch (e) {
    failure = e;
  }
  if (!failure) return;
  if (isPermanentError(failure)) throw failure;
  addSystemLog(`[Notif] Write failed, queued: ${(failure as { message?: string }).message ?? failure}`, 'warn');
  await queue();
}

// Register notification action types so iOS shows quick-action buttons on banners.
// Called both at module load AND inside initializeNativeApp() as a safety net.
export async function registerNotificationActionTypes(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          // Tasks: mark done, skip (won't do), or postpone by 1 hour
          id: 'task-actions',
          actions: [
            { id: 'done', title: reminderText('done') },
            { id: 'skip', title: reminderText('skip') },
            { id: 'postpone', title: reminderText('postpone') },
          ],
        },
        {
          // Habits: done, skip, or snooze 5 mins
          id: 'habit-actions',
          actions: [
            { id: 'done', title: reminderText('done') },
            { id: 'skip', title: reminderText('skip') },
            { id: 'snooze5', title: reminderText('snooze5') },
          ],
        },
        {
          // Prayers: done, skip, or snooze 5 mins
          id: 'prayer-actions',
          actions: [
            { id: 'done', title: reminderText('done') },
            { id: 'skip', title: reminderText('skip') },
            { id: 'snooze5', title: reminderText('snooze5') },
          ],
        },
        // Gym, meals and fasting: the buttons open the app, which applies them with the plan at hand.
        ...([
          ['plan-gym-actions', [['done', 'done'], ['skip', 'notGoing'], ['snooze30', 'in30']]],
          ['plan-meals-actions', [['done', 'allEaten'], ['snooze30', 'in30']]],
          ['plan-fast-actions', [['done', 'fastKept'], ['snooze30', 'in30']]],
        ] as const).map(([id, actions]) => ({
          id,
          actions: actions.map(([action, text]) => ({ id: action, title: reminderText(text), foreground: true })),
        })),
      ],
    });
    addSystemLog('registerNotificationActionTypes: Action types registered successfully', 'info');
  } catch (e: any) {
    addSystemLog(`registerNotificationActionTypes failed: ${e?.message || e}`, 'error');
    console.error('[LocalNotifications] registerActionTypes failed:', e);
  }
}

type TapHandler = (extra: Record<string, any>) => void;
let tapHandler: TapHandler | null = null;
let pendingTap: Record<string, any> | null = null;

/** The router registers here to open tapped reminders; a tap received before that is delivered at once. */
export function setNotificationTapHandler(handler: TapHandler | null): void {
  tapHandler = handler;
  if (handler && pendingTap) {
    const extra = pendingTap;
    pendingTap = null;
    handler(extra);
  }
}

// Wire up quick-action listeners (Done / Postpone / Snooze / Late).
// Call once at app startup with access to supabase + react-query client.
export function setupNotificationActionListeners(
  supabaseClient: any,
  queryClient: any,
  /** Where a tap goes; without it, the handler from setNotificationTapHandler. */
  onTap?: (extra: Record<string, any>) => void
) {
  if (!Capacitor.isNativePlatform()) return;

  LocalNotifications.addListener('localNotificationActionPerformed', async (result) => {
    const { actionId, notification } = result;

    // iOS sometimes delivers extra as a JSON string — parse defensively
    let extra: Record<string, any> = {};
    try {
      const raw = notification.extra;
      if (typeof raw === 'string') {
        extra = JSON.parse(raw);
      } else if (raw && typeof raw === 'object') {
        extra = raw as Record<string, any>;
      }
    } catch {
      extra = {};
    }

    addSystemLog(`[Notif] actionId="${actionId}" extra=${JSON.stringify(extra)}`, 'info');
    console.log(`[LocalNotifications] Action "${actionId}"`, JSON.stringify(extra));

    // The notification body itself was tapped (not a button): open the matching screen.
    if (actionId === 'tap') {
      if (onTap) onTap(extra);
      else if (tapHandler) tapHandler(extra);
      // A tap that started the app arrives before the router is mounted.
      else pendingTap = extra;
      return;
    }

    // Gym, meals and fasting: record the press; <PlanHabitSync /> applies it once the app is ready.
    // This comes first: these reminders carry a habitId too.
    if (extra.planSource) {
      if (actionId === 'snooze30') {
        await rescheduleNotificationSnooze(
          (notification.id + 400000) % 2147483647,
          30,
          notification.title ?? reminderText('healthTitle'),
          notification.body ?? '',
          notification.actionTypeId,
          extra,
        );
      } else if (actionId === 'done' || actionId === 'skip') {
        enqueuePlanAction({
          userId: extra.userId,
          action: actionId,
          source: extra.planSource,
          habitId: extra.habitId,
          date: extra.date,
          at: Date.now(),
        });
      }
      return;
    }

    // Ensure session is loaded before queries run
    let userId: string | undefined;
    try {
      const { data: { session } } = await supabaseClient.auth.getSession();
      userId = session?.user?.id;
    } catch (e) {
      addSystemLog(`[Notif] Failed to get user session: ${e}`, 'error');
      console.error('[Notif] Failed to get user session:', e);
    }

    // TASK: Done, Skip (won't do), or Postpone 1h
    if (extra.taskId) {
      if (actionId === 'done' || actionId === 'skip') {
        try {
          await performNotificationAction(supabaseClient, {
            entity: 'task',
            action: actionId,
            id: String(extra.taskId),
            userId,
          });
          void queryClient.invalidateQueries({ queryKey: ['tasks'] });
          console.log(`[Notif] Task marked ${actionId}:`, extra.taskId);
        } catch (e) {
          console.error(`[Notif] Failed to mark task ${actionId}:`, e);
        }
      } else if (actionId === 'postpone') {
        try {
          void rescheduleNotificationSnooze(
            (notification.id + 100000) % 2147483647,
            60,
            notification.title ?? reminderText('taskTitle'),
            notification.body ?? '',
            'task-actions',
            extra
          );
        } catch (e) {
          console.error('[Notif] Failed to postpone task:', e);
        }
      }
    }

    // HABIT: Done, Skip, or Snooze 5 mins. Prayer reminders carry a habitId too; they are handled below.
    if (extra.habitId && extra.date && !extra.prayerName) {
      if (actionId === 'done' || actionId === 'skip') {
        try {
          const dateStr = String(extra.date).split('T')[0];
          await performNotificationAction(supabaseClient, {
            entity: 'habit',
            action: actionId,
            id: String(extra.habitId),
            date: dateStr,
            userId,
          });

          void queryClient.invalidateQueries({ queryKey: ['habit-logs'] });
          void queryClient.invalidateQueries({ queryKey: ['habits'] });
          console.log(`[Notif] Habit logged ${actionId}:`, extra.habitId, dateStr);

          if (actionId === 'done') {
            // Completing a linked Quran habit (الورد اليومي / حفظ صفحه) advances the wird.
            try {
              const { data: h } = await supabaseClient
                .from('habits')
                .select('title')
                .eq('id', extra.habitId)
                .maybeSingle();
              if (h?.title) advanceWirdOnHabitComplete(h.title);
            } catch {}
          }
        } catch (e) {
          console.error(`[Notif] Failed to log habit ${actionId}:`, e);
        }
      } else if (actionId === 'snooze5') {
        try {
          void rescheduleNotificationSnooze(
            (notification.id + 300000) % 2147483647,
            5,
            notification.title ?? 'Habit Reminder',
            notification.body ?? '',
            'habit-actions',
            extra
          );
        } catch (e) {
          console.error('[Notif] Failed to snooze habit:', e);
        }
      }
    }

    // PRAYER: Done, Skip, Late, or Snooze +5m
    if (extra.prayerName && extra.date && extra.prayerHabitId && extra.habitId) {
      if (actionId === 'done' || actionId === 'skip') {
        try {
          await performNotificationAction(supabaseClient, {
            entity: 'prayer',
            action: actionId,
            id: String(extra.prayerHabitId),
            habitId: String(extra.habitId),
            date: String(extra.date),
            userId,
          });

          void queryClient.invalidateQueries({ queryKey: ['prayer-logs'] });
          void queryClient.invalidateQueries({ queryKey: ['prayer-tracker'] });
          void queryClient.invalidateQueries({ queryKey: ['habit-logs'] });
          void queryClient.invalidateQueries({ queryKey: ['habits'] });
          console.log(`[Notif] Prayer logged ${actionId}:`, extra.prayerName);
        } catch (e) {
          console.error(`[Notif] Failed to log prayer ${actionId}:`, e);
        }
      } else if (actionId === 'late') {
        try {
          const prayer = {
            prayerHabitId: extra.prayerHabitId as string,
            habitId: extra.habitId as string,
            date: extra.date as string,
            status: 'Late' as const,
            userId,
          };
          await sendOrQueue(
            () => writePrayerDone(prayer, supabaseClient).then(() => ({ error: null })),
            () => queueState({ entity: 'prayer_logs', op: 'mark', payload: prayer }),
          );

          void queryClient.invalidateQueries({ queryKey: ['prayer-logs'] });
          void queryClient.invalidateQueries({ queryKey: ['prayer-tracker'] });
          void queryClient.invalidateQueries({ queryKey: ['habit-logs'] });
          void queryClient.invalidateQueries({ queryKey: ['habits'] });
          console.log('[Notif] Prayer logged via helper:', extra.prayerName, actionId);
        } catch (e) {
          console.error('[Notif] Failed to log prayer via helper:', e);
        }
      } else if (actionId === 'snooze5') {
        try {
          void rescheduleNotificationSnooze(
            (notification.id + 200000) % 2147483647,
            5,
            notification.title ?? 'Prayer',
            notification.body ?? '',
            'prayer-actions',
            extra
          );
        } catch (e) {
          console.error('[Notif] Failed to snooze prayer:', e);
        }
      }
    }
  });
}

// Android native background bridge (plugin interface + session sharing): see androidNativeSession.ts
export { LifeOSAndroidBridge } from './androidNativeSession';
export type { LifeOSAndroidBridgePluginType } from './androidNativeSession';

/**
 * After sign-in on Android: hand the backend config + auth storage key to native, so background
 * workers can use (and refresh) the user's session. The session itself is already shared through
 * the native-backed auth storage (supabase.ts).
 */
export async function syncAndroidNativeBridge(userId: string) {
  if (!Capacitor.isNativePlatform()) return;
  // demo builds must never hand native workers a backend to upload to (DEMO_MODE disables it)
  if (!shouldUseNativeAuthStorage(import.meta.env.MODE, Capacitor.getPlatform(), DEMO_MODE)) return;
  try {
    const config = buildNativeBridgeConfig({
      userId,
      supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
      supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY,
    });
    if (!config) {
      addSystemLog('syncAndroidNativeBridge: no Supabase config in this build; native sync disabled', 'warn');
      return;
    }
    await LifeOSAndroidBridge.configure(config);
    addSystemLog('syncAndroidNativeBridge: configured native background sync', 'info');
  } catch (err: any) {
    addSystemLog(`syncAndroidNativeBridge failed: ${err?.message || err}`, 'warn');
  }
}

