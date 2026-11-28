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
import { DEMO_MODE } from './demo/demoMode';
import { LifeOSAndroidBridge, buildNativeBridgeConfig, shouldUseNativeAuthStorage } from './androidNativeSession';
import { getCurrentWirdInfo, advanceWirdOnHabitComplete } from '../../lib/quran-memorizer/src/services/quranData';

export type HapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'selection';

const ANDROID_VIBRATE_MS: Record<HapticStyle, number> = {
  selection: 10,
  light: 12,
  medium: 22,
  heavy: 38,
  success: 28,
  error: 45,
};

// Trigger device haptics (iOS Taptic Engine + Android native haptic feedback with vibrate fallback)
export async function triggerHaptics(style: HapticStyle = 'medium') {
  if (!Capacitor.isNativePlatform()) return;
  try {
    if (style === 'selection') {
      await Haptics.selectionChanged();
    } else if (style === 'success') {
      await Haptics.notification({ type: NotificationType.Success });
    } else if (style === 'error') {
      await Haptics.notification({ type: NotificationType.Error });
    } else {
      const impactStyle = style === 'light' ? ImpactStyle.Light : style === 'heavy' ? ImpactStyle.Heavy : ImpactStyle.Medium;
      await Haptics.impact({ style: impactStyle });
    }
  } catch (e) {
    // Fallback on Android devices where HapticFeedbackConstants may be suppressed
    if (Capacitor.getPlatform() === 'android') {
      try {
        await Haptics.vibrate({ duration: ANDROID_VIBRATE_MS[style] ?? 18 });
        return;
      } catch {
        // Ignore if vibration permission/motor unavailable
      }
    }
    console.warn('Haptics failed', e);
  }
}

export const ANDROID_NOTIFICATION_CHANNELS = [
  {
    id: 'lifeos-tasks',
    name: 'Task Reminders',
    description: 'Due task reminders and quick actions',
    importance: 4 as const,
    visibility: 1 as const,
    sound: 'default',
    vibration: true,
    lights: true,
  },
  {
    id: 'lifeos-habits',
    name: 'Habit Reminders',
    description: 'Daily habit, Azkar, and Quran wird reminders',
    importance: 4 as const,
    visibility: 1 as const,
    sound: 'default',
    vibration: true,
    lights: true,
  },
  {
    id: 'lifeos-prayers',
    name: 'Prayer Times',
    description: 'Adhan and daily prayer reminders',
    importance: 5 as const,
    visibility: 1 as const,
    sound: 'default',
    vibration: true,
    lights: true,
  },
  {
    id: 'lifeos-events',
    name: 'Calendar Events',
    description: 'Upcoming calendar events and meetings',
    importance: 4 as const,
    visibility: 1 as const,
    sound: 'default',
    vibration: true,
    lights: true,
  },
  {
    id: 'lifeos-general',
    name: 'General Notifications',
    description: 'System alerts, sync updates, and test notifications',
    importance: 4 as const,
    visibility: 1 as const,
    sound: 'default',
    vibration: true,
    lights: true,
  },
];

let androidChannelsPromise: Promise<void> | null = null;

/** Ensure Android notification channels exist (no-op on iOS/web). */
export async function ensureAndroidNotificationChannels(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
  if (!androidChannelsPromise) {
    androidChannelsPromise = (async () => {
      for (const ch of ANDROID_NOTIFICATION_CHANNELS) {
        try {
          await LocalNotifications.createChannel(ch);
        } catch (err) {
          console.warn(`[LocalNotifications] Failed creating channel ${ch.id}:`, err);
        }
      }
    })().catch(() => {
      androidChannelsPromise = null;
    });
  }
  await androidChannelsPromise;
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

    // 2. Request Badge permissions and clear badge count (non-fatal on Android launchers without badge support)
    try {
      const badgePermissions = await Badge.checkPermissions();
      if (badgePermissions.display !== 'granted') {
        await Badge.requestPermissions();
      }
      await Badge.clear();
    } catch {
      // Non-fatal: some Android OEMs/launchers don't support launcher badges
    }

    // 3. Ensure Android notification channels exist before requesting permission or scheduling
    await ensureAndroidNotificationChannels();

    // 4. Request Local Notifications permission once at startup
    try {
      const notifPermissions = await LocalNotifications.checkPermissions();
      addSystemLog(`initializeNativeApp: checkPermissions display = ${notifPermissions.display}`, 'info');
      if (notifPermissions.display !== 'granted') {
        const req = await LocalNotifications.requestPermissions();
        addSystemLog(`initializeNativeApp: requestPermissions display = ${req.display}`, 'info');
      }
    } catch (e: any) {
      addSystemLog(`initializeNativeApp: notification permission failed: ${e?.message || e}`, 'warn');
    }

    // 5. Register notification action types — also called standalone at module load
    await registerNotificationActionTypes();

    // 6. Hide splash screen after app is fully loaded
    try {
      await SplashScreen.hide();
    } catch {
      // Non-fatal if splash already auto-hid
    }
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

    const isAndroid = Capacitor.getPlatform() === 'android';
    if (isAndroid) {
      await ensureAndroidNotificationChannels();
    }

    const pending = await LocalNotifications.getPending();
    const now = new Date();
    const nowMs = now.getTime();
    const endLimit = new Date(nowMs + 7 * 24 * 60 * 60 * 1000);
    const todayStr = format(now, 'yyyy-MM-dd');

    const upcomingList: Array<{
      id: number;
      title: string;
      body: string;
      at: Date;
      extra?: Record<string, any>;
      actionTypeId?: string;
      channelId?: string;
    }> = [];

    // Helper: detect if a string contains Arabic characters
    const isArabic = (text: string) => /[\u0600-\u06FF]/.test(text);

    // 1. Sync Tasks (Cap at 20)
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
        const isAr = isArabic(task.title);
        return {
          id: hashCode('task-' + task.id),
          title: 'Task Reminder',
          body: isAr ? `يلا عشان وراك مهمة ${task.title}` : `Ready to tackle ${task.title}`,
          at: taskTriggerDate(task.due_date, task.due_time, task.early_reminder_minutes),
          extra: { taskId: task.id },
          actionTypeId: 'task-actions'
        };
      })
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .slice(0, 20);

    upcomingList.push(...taskReminders);

    // 2. Sync Habits (Cap at 15)
    const activeHabits = habits.filter(h => h.notify_enabled && !h.is_archived && h.habit_type !== 'detox');
    const habitReminders: typeof upcomingList = [];

    for (let i = 0; i <= 7; i++) {
      const targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const dateString = format(targetDate, 'yyyy-MM-dd');

      for (const habit of activeHabits) {
        if (!isHabitScheduledForDate(habit, targetDate)) continue;

        // Skip scheduling if it's already completed today
        const isCompletedToday = todayHabitLogs.some(
          (log) => log.habit_id === habit.id && log.completed === true
        );
        if (isCompletedToday && dateString === todayStr) continue;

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
          const isAr = isArabic(habit.title);
          const isMulk = /المُ?لك|mulk/i.test(habit.title) || /المُ?لك|mulk/i.test(habit.description ?? '');
          const isKahf = /الكهف|kahf/i.test(habit.title) || /الكهف|kahf/i.test(habit.description ?? '');
          const titleIsMem = !isMulk && !isKahf && /memoriz|حفظ|تحفيظ|تسميع|تثبيت/i.test(habit.title);
          const titleIsRead = !isMulk && !isKahf && /read|تلاوة|قراءة|ورد/i.test(habit.title);
          // Title-based reading/memorization takes precedence over habit_type so a
          // reading-wird habit (e.g. الورد اليومي) is never treated as memorization.
          const isMemHabit = titleIsMem || (!titleIsRead && !titleIsMem && habit.habit_type === 'quran_memorization');
          const isReadHabit = titleIsRead || (!titleIsMem && !titleIsRead && habit.habit_type === 'quran_reading');
          const isQuranHabit = isMulk || isKahf || isMemHabit || isReadHabit || /quran|قران|قرآن|قراٰن/i.test(habit.title);

          let notifTitle = isAr ? `تذكير بالعادات ${habit.title}` : 'Habit Reminder';
          let notifBody = isAr ? `يلا عشان دة وقت ${habit.title}` : `Time to focus on ${habit.title}`;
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
    habitReminders.sort((a, b) => a.at.getTime() - b.at.getTime());
    upcomingList.push(...habitReminders.slice(0, 15));

    // 3. Sync Calendar Events (Cap at 15)
    const eventReminders: typeof upcomingList = [];
    for (const event of events) {
      const instances = generateEventInstances(event, 7);
      for (const start of instances) {
        if (start.getTime() > nowMs) {
          const isAr = isArabic(event.title);
          const isQuranEvent = /sheikh|حفظ|قران|قرآن|تسميع|تحفيظ|تثبيت|شيخ|tahfez|quran|halqah|حلقة/i.test(event.title) || event.category === 'quran' || event.type === 'quran';

          let notifTitle = isAr ? `موعد ${event.title}` : 'Calendar Event';
          let notifBody = `${event.title} is starting`;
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
    eventReminders.sort((a, b) => a.at.getTime() - b.at.getTime());
    upcomingList.push(...eventReminders.slice(0, 15));

    // 4. Sync Prayer Alerts (Cap at 14)
    const prayerAlerts: typeof upcomingList = [];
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

            // Skip scheduling if this prayer was already completed today
            const isCompletedToday = todayPrayerLogs.some(
              (log) => log.prayer_habit_id === setting.prayer_habit_id && (log.status === 'done' || log.status === 'late')
            );
            if (isCompletedToday && dateString === todayStr) continue;

            if (triggerAt.getTime() > nowMs && triggerAt.getTime() <= endLimit.getTime()) {
              prayerAlerts.push({
                id: hashCode(`prayer-${prayer.name}-${dateString}`),
                title: `${prayer.name} Prayer`,
                body: `Time for ${prayer.name}`,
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
    prayerAlerts.sort((a, b) => a.at.getTime() - b.at.getTime());
    upcomingList.push(...prayerAlerts.slice(0, 14));

    const finalUpcoming = upcomingList.sort((a, b) => a.at.getTime() - b.at.getTime());

    // Clear all pending notifications first to prevent stale dates/rescheduling bugs
    if (pending.notifications.length > 0) {
      const idsToCancel = pending.notifications.map((n) => ({ id: n.id }));
      await LocalNotifications.cancel({ notifications: idsToCancel });
    }

    if (finalUpcoming.length > 0) {
      await LocalNotifications.schedule({
        notifications: finalUpcoming.map((n) => {
          const channelId =
            n.channelId ??
            (n.actionTypeId === 'task-actions'
              ? 'lifeos-tasks'
              : n.actionTypeId === 'habit-actions'
                ? 'lifeos-habits'
                : n.actionTypeId === 'prayer-actions'
                  ? 'lifeos-prayers'
                  : 'lifeos-events');
          return {
            id: n.id,
            title: n.title,
            body: n.body,
            schedule: { at: n.at, allowWhileIdle: true },
            extra: n.extra,
            sound: 'default',
            ...(isAndroid ? { channelId, smallIcon: 'ic_stat_lifeos' } : {}),
            ...(n.actionTypeId ? { actionTypeId: n.actionTypeId } : {}),
          };
        }),
      });
      addSystemLog(`syncAllLocalNotifications: Successfully scheduled ${finalUpcoming.length} notifications (cleared ${pending.notifications.length} old ones)`, 'info');
      console.log(`[LocalNotifications] Synced ${finalUpcoming.length} active reminders`);
    } else {
      addSystemLog(`syncAllLocalNotifications: No upcoming notifications to schedule (cleared ${pending.notifications.length} old ones)`, 'info');
    }
  } catch (e: any) {
    addSystemLog(`syncAllLocalNotifications failed: ${e?.message || e}`, 'error');
    console.error('[LocalNotifications] Sync failed:', e);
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
    const isAndroid = Capacitor.getPlatform() === 'android';
    if (isAndroid) {
      await ensureAndroidNotificationChannels();
    }
    const perms = await LocalNotifications.checkPermissions();
    if (perms.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      addSystemLog(`sendTestNotification: requestPermissions status = ${req.display}`, 'info');
      if (req.display !== 'granted') {
        throw new Error('Notification permission denied. Enable notifications in Android App Settings.');
      }
    }
    const fireAt = new Date(Date.now() + 5000);
    addSystemLog(`sendTestNotification: Scheduling test notification for ${fireAt.toISOString()}`, 'info');
    await LocalNotifications.schedule({
      notifications: [{
        id: 999999,
        title: 'lifeOS Test Notification',
        body: 'Native notifications are configured and working!',
        schedule: { at: fireAt, allowWhileIdle: true },
        sound: 'default',
        ...(isAndroid ? { channelId: 'lifeos-general', smallIcon: 'ic_stat_lifeos' } : {}),
      }]
    });
    void triggerHaptics('success');
    addSystemLog('sendTestNotification: Scheduled successfully', 'info');
  } catch (e: any) {
    addSystemLog(`sendTestNotification failed: ${e?.message || e}`, 'error');
    console.error('Test notification failed', e);
    throw e;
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
    const isAndroid = Capacitor.getPlatform() === 'android';
    if (isAndroid) {
      await ensureAndroidNotificationChannels();
    }
    const channelId =
      actionTypeId === 'task-actions'
        ? 'lifeos-tasks'
        : actionTypeId === 'habit-actions'
          ? 'lifeos-habits'
          : actionTypeId === 'prayer-actions'
            ? 'lifeos-prayers'
            : 'lifeos-general';
    const at = new Date(Date.now() + minutes * 60000);
    await LocalNotifications.schedule({
      notifications: [{
        id,
        title,
        body,
        schedule: { at, allowWhileIdle: true },
        sound: 'default',
        ...(isAndroid ? { channelId, smallIcon: 'ic_stat_lifeos' } : {}),
        ...(actionTypeId ? { actionTypeId } : {}),
        ...(extra ? { extra } : {})
      }]
    });
  } catch (e: any) {
    addSystemLog(`rescheduleNotificationSnooze failed: ${e?.message || e}`, 'error');
    console.error('[LocalNotifications] Snooze failed:', e);
  }
}

async function upsertPrayerLogWithHabitSyncDirect(
  supabaseClient: any,
  input: {
    prayerHabitId: string;
    habitId: string;
    date: string;
    status: 'done' | 'late';
    userId?: string;
  }
) {
  const nowIso = new Date().toISOString();
  const completed = true;

  // 1. Maybe get existing prayer log
  const { data: existingPrayerLog } = await supabaseClient
    .from('prayer_logs')
    .select('id')
    .eq('prayer_habit_id', input.prayerHabitId)
    .eq('date', input.date)
    .maybeSingle();

  let prayerLogId: string;
  if (existingPrayerLog?.id) {
    const { data, error } = await supabaseClient
      .from('prayer_logs')
      .update({
        status: input.status,
        prayed_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', existingPrayerLog.id)
      .select('id')
      .single();
    if (error) throw error;
    prayerLogId = data.id as string;
  } else {
    const { data, error } = await supabaseClient
      .from('prayer_logs')
      .insert({
        prayer_habit_id: input.prayerHabitId,
        date: input.date,
        status: input.status,
        prayed_at: nowIso,
        ...(input.userId ? { user_id: input.userId } : {})
      })
      .select('id')
      .single();
    if (error) throw error;
    prayerLogId = data.id as string;
  }

  // 2. Sync with habit logs
  const { data: existingHabitLog } = await supabaseClient
    .from('habit_logs')
    .select('id')
    .eq('habit_id', input.habitId)
    .eq('date', input.date)
    .maybeSingle();

  let habitLogId: string;
  if (existingHabitLog?.id) {
    const { data, error } = await supabaseClient
      .from('habit_logs')
      .update({
        completed,
        source: 'prayer',
      })
      .eq('id', existingHabitLog.id)
      .select('id')
      .single();
    if (error) throw error;
    habitLogId = data.id as string;
  } else {
    const { data, error } = await supabaseClient
      .from('habit_logs')
      .insert({
        habit_id: input.habitId,
        date: input.date,
        completed,
        source: 'prayer',
        ...(input.userId ? { user_id: input.userId } : {})
      })
      .select('id')
      .single();
    if (error) throw error;
    habitLogId = data.id as string;
  }

  // 3. Link back
  await supabaseClient
    .from('prayer_logs')
    .update({ habit_log_id: habitLogId })
    .eq('id', prayerLogId);
}

// Register notification action types so iOS shows quick-action buttons on banners.
// Called both at module load AND inside initializeNativeApp() as a safety net.
export async function registerNotificationActionTypes(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          // Tasks: mark done or postpone by 1 hour
          id: 'task-actions',
          actions: [
            { id: 'done', title: 'Done' },
            { id: 'postpone', title: 'Postpone 1h' },
          ],
        },
        {
          // Habits: done or snooze 5 mins
          id: 'habit-actions',
          actions: [
            { id: 'done', title: 'Done' },
            { id: 'snooze5', title: '+5 mins' },
          ],
        },
        {
          // Prayers: done or snooze 5 mins
          id: 'prayer-actions',
          actions: [
            { id: 'done', title: 'Done' },
            { id: 'snooze5', title: '+5 mins' },
          ],
        },
      ],
    });
    addSystemLog('registerNotificationActionTypes: Action types registered successfully', 'info');
  } catch (e: any) {
    addSystemLog(`registerNotificationActionTypes failed: ${e?.message || e}`, 'error');
    console.error('[LocalNotifications] registerActionTypes failed:', e);
  }
}

// Wire up quick-action listeners (Done / Postpone / Snooze / Late).
// Call once at app startup with access to supabase + react-query client.
export function setupNotificationActionListeners(supabaseClient: any, queryClient: any) {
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

    // When the user taps the notification body itself (not a button), navigate to relevant route
    if (actionId === 'tap') {
      try {
        if (extra.quranPage || extra.targetRoute === 'quran') {
          const page = extra.quranPage || 1;
          const surah = extra.quranSurah || 1;
          const mode = extra.quranMode || 'reader';
          localStorage.setItem('quran_active_page_v1', page.toString());
          localStorage.setItem('quran_last_position_v1', JSON.stringify({ activeTab: 'reader', selectedSurah: surah }));
          window.dispatchEvent(new CustomEvent('lifeos:openQuran', { detail: { page, surah, mode, tab: 'reader' } }));
          window.location.href = `lifeos://quran?page=${page}&surah=${surah}&mode=${mode}`;
        } else if (extra.taskId) {
          window.location.href = 'lifeos://tasks';
        } else if (extra.habitId) {
          window.location.href = 'lifeos://habits';
        } else if (extra.prayerName) {
          window.location.href = 'lifeos://habits';
        } else if (extra.calendarEventId) {
          window.location.href = 'lifeos://calendar';
        }
      } catch { /* non-fatal */ }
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

    // TASK: Done or Postpone 1h
    if (extra.taskId) {
      if (actionId === 'done') {
        try {
          await supabaseClient.from('tasks')
            .update({ is_completed: true, completed_at: new Date().toISOString() })
            .eq('id', extra.taskId);
          void queryClient.invalidateQueries({ queryKey: ['tasks'] });
          console.log('[Notif] Task marked done:', extra.taskId);
        } catch (e) {
          console.error('[Notif] Failed to complete task:', e);
        }
      } else if (actionId === 'postpone') {
        try {
          void rescheduleNotificationSnooze(
            (notification.id + 100000) % 2147483647,
            60,
            notification.title ?? 'Task Reminder',
            notification.body ?? '',
            'task-actions',
            extra
          );
        } catch (e) {
          console.error('[Notif] Failed to postpone task:', e);
        }
      }
    }

    // HABIT: Done or Snooze 5 mins
    if (extra.habitId && extra.date) {
      if (actionId === 'done') {
        try {
          const dateOnly = extra.date.split('T')[0];

          const { data: existing } = await supabaseClient
            .from('habit_logs')
            .select('id')
            .eq('habit_id', extra.habitId)
            .eq('date', dateOnly)
            .maybeSingle();

          if (existing?.id) {
            await supabaseClient
              .from('habit_logs')
              .update({
                completed: true,
                completed_at: new Date().toISOString()
              })
              .eq('id', existing.id);
          } else {
            await supabaseClient
              .from('habit_logs')
              .insert({
                habit_id: extra.habitId,
                date: dateOnly,
                completed: true,
                completed_at: new Date().toISOString(),
                ...(userId ? { user_id: userId } : {})
              });
          }

          void queryClient.invalidateQueries({ queryKey: ['habit-logs'] });
          void queryClient.invalidateQueries({ queryKey: ['habits'] });
          console.log('[Notif] Habit logged done:', extra.habitId, extra.date);

          // Completing a linked Quran habit (الورد اليومي / حفظ صفحه) advances the wird.
          try {
            const { data: h } = await supabaseClient
              .from('habits')
              .select('title')
              .eq('id', extra.habitId)
              .maybeSingle();
            if (h?.title) advanceWirdOnHabitComplete(h.title);
          } catch {}
        } catch (e) {
          console.error('[Notif] Failed to log habit:', e);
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

    // PRAYER: Done or Snooze +5m
    if (extra.prayerName && extra.date && extra.prayerHabitId && extra.habitId) {
      if (actionId === 'done' || actionId === 'late') {
        try {
          await upsertPrayerLogWithHabitSyncDirect(supabaseClient, {
            prayerHabitId: extra.prayerHabitId,
            habitId: extra.habitId,
            date: extra.date,
            status: actionId as 'done' | 'late',
            userId
          });

          void queryClient.invalidateQueries({ queryKey: ['prayer-logs'] });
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

