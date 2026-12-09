import { planEntry, planSourceOf } from '../lib/planHabits';
import { buildPlanReminders } from '../lib/planReminders';
import { useUIStore } from '../stores/useUIStore';
import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';
import { useTasks } from './useTasks';
import { useHabits, useTodayHabitLogs, useHabitAverages } from './useHabits';
import { useCalendarEvents } from './useCalendar';
import { useAuth } from './useAuth';
import { isDesktopApp } from '../lib/platform';
import { sendDesktopNotification } from '../lib/desktop';
import { desktopRemindersEnabled } from '../lib/desktopReminders';
import { supabase } from '../lib/supabase';
import { isPrayerStatusComplete } from '../lib/prayerStatus';
import { getCurrentWirdInfo } from '../../lib/quran-memorizer/src/services/quranData';

export interface DesktopReminderActionDetail {
  entity: 'task' | 'habit' | 'prayer';
  id: string;
  habitId?: string;
  date?: string;
  title: string;
  body: string;
}

function emitDesktopReminderAction(detail: DesktopReminderActionDetail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('lifeos:desktop-reminder', { detail }));
}

function generateEventInstances(event: any, daysAhead = 1): Date[] {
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

/** Native notifications go through the desktop shell. They report no click. */
function sendNativeNotification(title: string, body: string): void {
  void sendDesktopNotification(title, body).catch((err: unknown) => {
    console.error('[DesktopReminders] Notification failed', err);
  });
}

function isHabitScheduledForDate(habit: any, date: Date): boolean {
  if (planSourceOf(habit)) return planEntry(habit, date)?.due === true;
  if (habit.frequency === 'Daily') return true;
  const weekDays = habit.week_days ?? [];
  if (weekDays.length === 0) return false;
  const day = date.getDay();
  return weekDays.some((d: any) => Number(d) === day);
}

function taskTriggerDate(due_date: string, due_time?: string | null, early_reminder_minutes?: number | null): Date {
  const [y, mo, d] = due_date.split('T')[0].split('-').map(Number);
  let h = 9, m = 0;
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

export function useDesktopLocalNotifications() {
  const { user } = useAuth();
  const { data: tasks } = useTasks();
  const { data: habits } = useHabits();
  const { data: events } = useCalendarEvents();
  const { data: todayHabitLogs = [] } = useTodayHabitLogs();
  const { data: habitAverages = {} } = useHabitAverages();

  const isDesktop = isDesktopApp();
  const todayKey = new Date().toLocaleDateString('en-CA');
  const lat = useUIStore((s) => s.prayerLatitude);
  const lng = useUIStore((s) => s.prayerLongitude);

  const { data: prayerSettings = [] } = useQuery({
    queryKey: ['prayer-tracker', user?.id, 'settings', 'reminders'],
    enabled: isDesktop && !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prayer_notification_settings')
        .select('*, prayer_habit:prayer_habits(*)')
        .eq('user_id', user!.id);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: todayPrayerLogs = [] } = useQuery({
    queryKey: ['prayer-tracker', user?.id, 'today', todayKey, 'reminders'],
    enabled: isDesktop && !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prayer_logs')
        .select('*')
        .eq('user_id', user!.id)
        .eq('date', todayKey);
      if (error) throw error;
      return data ?? [];
    },
  });

  const shownNotifsRef = useRef<Set<string>>(new Set());

  // Load shown notifications from localStorage to avoid double alerting
  useEffect(() => {
    if (!isDesktop) return;
    try {
      const saved = localStorage.getItem('desktop_shown_notifications');
      if (saved) {
        const arr = JSON.parse(saved);
        if (Array.isArray(arr)) {
          shownNotifsRef.current = new Set(arr);
        }
      }
    } catch (e) {
      console.error('[DesktopReminders] Failed to load shown list', e);
    }
  }, [isDesktop]);

  useEffect(() => {
    if (!isDesktop || !user || !tasks || !habits || !events) return;

    const checkInterval = setInterval(() => {
      if (!desktopRemindersEnabled()) return;

      const now = new Date();
      const nowMs = now.getTime();
      const todayStr = now.toLocaleDateString('en-CA');

      // 15 minutes lookback limit to avoid trigger spam on startup
      const fifteenMinsAgo = nowMs - 15 * 60 * 1000;

      // 1. Check Tasks Reminders
      tasks.forEach((task) => {
        if (task.is_completed || task.is_wont_do) return;
        const isReminderEnabled = task.reminders_enabled || !!task.due_time;
        if (!task.due_date || !isReminderEnabled) return;

        const triggerAt = taskTriggerDate(task.due_date, task.due_time, task.early_reminder_minutes);
        const triggerTime = triggerAt.getTime();

        if (triggerTime > fifteenMinsAgo && triggerTime <= nowMs) {
          const key = `task-${task.id}-${triggerTime}`;
          if (!shownNotifsRef.current.has(key)) {
            shownNotifsRef.current.add(key);
            localStorage.setItem('desktop_shown_notifications', JSON.stringify(Array.from(shownNotifsRef.current)));

            const isAr = /[\u0600-\u06FF]/.test(task.title);
            const title = 'Task Reminder';
            const body = isAr ? `يلا عشان وراك مهمة ${task.title}` : `Ready to tackle ${task.title}`;
            sendNativeNotification(title, body);
            emitDesktopReminderAction({ entity: 'task', id: task.id, title, body });
          }
        }
      });

      // 2. Check Habit Reminders
      const activeHabits = habits.filter(h => h.notify_enabled && !h.is_archived && h.habit_type !== 'detox' && !planSourceOf(h));
      activeHabits.forEach((habit) => {
        if (!isHabitScheduledForDate(habit, now)) return;

        const isSettledToday = todayHabitLogs.some(
          (log) => log.habit_id === habit.id && (log.completed === true || log.skipped === true)
        );
        if (isSettledToday) return;

        let h = 9, m = 0;
        const rawTime = habit.notify_time || habit.time;
        if (rawTime) {
          const [th, tm] = rawTime.split(':').map(Number);
          if (!Number.isNaN(th) && !Number.isNaN(tm)) {
            h = th; m = tm;
          }
        } else if (habitAverages && typeof habitAverages[habit.id] === 'number') {
          const avgMinutes = habitAverages[habit.id];
          h = Math.floor(avgMinutes / 60);
          m = avgMinutes % 60;
        }
        const triggerAt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
        const triggerTime = triggerAt.getTime();

        if (triggerTime > fifteenMinsAgo && triggerTime <= nowMs) {
          const key = `habit-${habit.id}-${todayStr}`;
          if (!shownNotifsRef.current.has(key)) {
            shownNotifsRef.current.add(key);
            localStorage.setItem('desktop_shown_notifications', JSON.stringify(Array.from(shownNotifsRef.current)));

            const isAr = /[\u0600-\u06FF]/.test(habit.title);
            const isMulk = /المُ?لك|mulk/i.test(habit.title) || /المُ?لك|mulk/i.test(habit.description ?? '');
            const isKahf = /الكهف|kahf/i.test(habit.title) || /الكهف|kahf/i.test(habit.description ?? '');
            const titleIsMem = !isMulk && !isKahf && /memoriz|حفظ|تحفيظ|تسميع|تثبيت/i.test(habit.title);
            const titleIsRead = !isMulk && !isKahf && /read|تلاوة|قراءة|ورد/i.test(habit.title);
            // Title-based reading/memorization takes precedence over habit_type so a
            // reading-wird habit (e.g. الورد اليومي) is never treated as memorization.
            const habitType = habit.habit_type as string | undefined;
            const isMemHabit = titleIsMem || (!titleIsRead && !titleIsMem && habitType === 'quran_memorization');
            const isReadHabit = titleIsRead || (!titleIsMem && !titleIsRead && habitType === 'quran_reading');
            const isQuranHabit = isMulk || isKahf || isMemHabit || isReadHabit || /quran|قران|قرآن|قراٰن/i.test(habit.title);

            let notifTitle = isAr ? `تذكير بالعادات: ${habit.title}` : 'Habit Reminder';
            let notifBody = isAr ? `يلا عشان دة وقت: ${habit.title}` : `Time to focus on: ${habit.title}`;

            if (isMulk) {
              notifTitle = isAr ? 'سورة الملك' : 'Surah Al-Mulk';
              notifBody = isAr
                ? 'حان وقت قراءة سورة الملك (المنجية من عذاب القبر) • صفحة 562'
                : 'Time to read Surah Al-Mulk • Page 562';
            } else if (isKahf) {
              notifTitle = isAr ? 'سورة الكهف' : 'Surah Al-Kahf';
              notifBody = isAr
                ? 'نور ما بين الجمعتين — حان وقت قراءة سورة الكهف • صفحة 293'
                : 'Time to read Surah Al-Kahf • Page 293';
            } else if (isQuranHabit) {
              const wird = getCurrentWirdInfo();
              if (isReadHabit && !isMemHabit) {
                notifTitle = isAr ? 'ورد تلاوة القرآن الكريم' : 'Quran Reading';
                notifBody = isAr
                  ? `حان وقت ورد التلاوة — سورة ${wird.reading.surahName} (الآية ${wird.reading.ayahNumber}) • صفحة ${wird.reading.page}`
                  : `Time for Quran Reading — Surah ${wird.reading.surahName} (Ayah ${wird.reading.ayahNumber}) • Page ${wird.reading.page}`;
              } else {
                notifTitle = isAr ? 'ورد حفظ القرآن الكريم' : 'Quran Memorization';
                notifBody = isAr
                  ? `حان وقت ورد الحفظ — سورة ${wird.memorization.surahName} (الآية ${wird.memorization.ayahNumber}) • صفحة ${wird.memorization.page}`
                  : `Time for Quran Memorization — Surah ${wird.memorization.surahName} (Ayah ${wird.memorization.ayahNumber}) • Page ${wird.memorization.page}`;
              }
            }

            sendNativeNotification(notifTitle, notifBody);
            emitDesktopReminderAction({
              entity: 'habit',
              id: habit.id,
              date: todayStr,
              title: notifTitle,
              body: notifBody,
            });
          }
        }
      });

      // 2b. Check Prayer Reminders (when location is configured)
      const enabledPrayers = (prayerSettings as any[]).filter((s) => s.enabled);
      if (enabledPrayers.length > 0 && lat && lng) {
        try {
          const params = CalculationMethod.MuslimWorldLeague();
          params.madhab = Madhab.Shafi;
          const times = new PrayerTimes(new Coordinates(lat, lng), now, params);
          const dailyPrayers = [
            { name: 'Fajr', time: times.fajr },
            { name: 'Dhuhr', time: times.dhuhr },
            { name: 'Asr', time: times.asr },
            { name: 'Maghrib', time: times.maghrib },
            { name: 'Isha', time: times.isha },
          ];
          for (const prayer of dailyPrayers) {
            const setting = enabledPrayers.find((s) => s.prayer_habit?.prayer_name === prayer.name);
            if (!setting || !prayer.time) continue;
            const settled = (todayPrayerLogs as any[]).some(
              (l) => l.prayer_habit_id === setting.prayer_habit_id && (isPrayerStatusComplete(l.status) || l.status === 'Skipped')
            );
            if (settled) continue;
            const triggerTime = prayer.time.getTime() + (setting.offset_minutes || 0) * 60000;
            if (triggerTime > fifteenMinsAgo && triggerTime <= nowMs) {
              const key = `prayer-${prayer.name}-${todayStr}`;
              if (!shownNotifsRef.current.has(key)) {
                shownNotifsRef.current.add(key);
                localStorage.setItem('desktop_shown_notifications', JSON.stringify(Array.from(shownNotifsRef.current)));
                const title = `${prayer.name} Prayer`;
                const body = `Time for ${prayer.name}`;
                sendNativeNotification(title, body);
                emitDesktopReminderAction({
                  entity: 'prayer',
                  id: setting.prayer_habit_id,
                  habitId: setting.prayer_habit?.habit_id,
                  date: todayStr,
                  title,
                  body,
                });
              }
            }
          }
        } catch {}
      }

      // Gym, meals and fasting
      const { language, privacyMode } = useUIStore.getState();
      const planDue = buildPlanReminders({
        habits, logs: todayHabitLogs, now: new Date(fifteenMinsAgo), days: 2, privacy: privacyMode, lang: language,
      });
      for (const reminder of planDue) {
        const at = reminder.at.getTime();
        const key = `plan-${reminder.id}-${at}`;
        if (at > nowMs || shownNotifsRef.current.has(key)) continue;
        shownNotifsRef.current.add(key);
        localStorage.setItem('desktop_shown_notifications', JSON.stringify(Array.from(shownNotifsRef.current)));
        sendNativeNotification(reminder.title, reminder.body);
      }

      // 3. Check Calendar Event Reminders
      events.forEach((event) => {
        const instances = generateEventInstances(event, 1);
        instances.forEach((start) => {
          const startTime = start.getTime();
          if (startTime > fifteenMinsAgo && startTime <= nowMs) {
            const key = `event-${event.id}-${startTime}`;
            if (!shownNotifsRef.current.has(key)) {
              shownNotifsRef.current.add(key);
              localStorage.setItem('desktop_shown_notifications', JSON.stringify(Array.from(shownNotifsRef.current)));

              const isAr = /[\u0600-\u06FF]/.test(event.title);
              const isQuranEvent = /sheikh|حفظ|قران|قرآن|تسميع|تحفيظ|تثبيت|شيخ|tahfez|quran|halqah|حلقة/i.test(event.title) || event.category === 'quran' || (event.type as string) === 'quran';

              let notifTitle = isAr ? `موعد ${event.title}` : 'Calendar Event';
              let notifBody = `${event.title} is starting`;

              if (isQuranEvent) {
                const wird = getCurrentWirdInfo();
                notifTitle = isAr ? `موعد ${event.title}` : `${event.title}`;
                notifBody = isAr
                  ? `حان موعد الجلسة والتسميع — موضع الحفظ: صفحة ${wird.memorization.page} (سورة ${wird.memorization.surahName})`
                  : `${event.title} is starting — Memorization: Page ${wird.memorization.page} (${wird.memorization.surahName})`;
              }

              sendNativeNotification(notifTitle, notifBody);
            }
          }
        });
      });

      // Clean up old keys (older than 3 days) to prevent unbounded storage growth
      if (shownNotifsRef.current.size > 200) {
        const threshold = nowMs - 3 * 24 * 60 * 60 * 1000;
        const cleaned = new Set<string>();
        shownNotifsRef.current.forEach((k) => {
          const parts = k.split('-');
          const ts = Number(parts[parts.length - 1]);
          if (!Number.isNaN(ts) && ts > threshold) {
            cleaned.add(k);
          } else if (k.startsWith('habit-')) {
            // Keep habit keys for the last 3 days
            cleaned.add(k);
          }
        });
        shownNotifsRef.current = cleaned;
        localStorage.setItem('desktop_shown_notifications', JSON.stringify(Array.from(shownNotifsRef.current)));
      }

    }, 120_000); // 🔇 Reduced from 30s → 120s to stop burning API egress via dependency refetches

    return () => clearInterval(checkInterval);
  }, [isDesktop, user, tasks, habits, events, todayHabitLogs, habitAverages, prayerSettings, todayPrayerLogs, lat, lng]);
}
