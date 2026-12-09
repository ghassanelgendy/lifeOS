/**
 * Android APK and iOS: keeps the phone's reminders in step with the app's data. It re-syncs when
 * that data changes, when the app resumes (permission just allowed) and when the date changes, so
 * the 7-day window never runs down. Nothing polls and a resume alone fetches nothing new until the
 * date changes. Renders nothing; <AndroidNotifications /> must be inside the Router.
 */
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { useAuth } from '../hooks/useAuth';
import { useResumeRevision } from '../hooks/useResumeRevision';
import { useTasks } from '../hooks/useTasks';
import { useHabits, useTodayHabitLogs, useHabitAverages } from '../hooks/useHabits';
import { useCalendarEvents } from '../hooks/useCalendar';
import { useUIStore } from '../stores/useUIStore';
import { supabase } from '../lib/supabase';
import { queryClient } from '../lib/queryClient';
import { isAndroidNative } from '../lib/androidAuth';
import { LifeOSAndroidBridge } from '../lib/androidNativeSession';
import { LifeOSIosBridge } from '../lib/iosNativeSession';
import { ensureReminderChannels, type NotificationExtra } from '../lib/androidNotifications';
import { useOpenReminderTap } from '../hooks/useOpenReminderTap';
import {
  registerNotificationActionTypes,
  setupNotificationActionListeners,
  syncAllLocalNotifications,
} from '../lib/nativeBridge';
import { DEMO_MODE } from '../lib/demo/demoMode';
import { REMINDERS_CHANGED } from '../lib/reminderSwitch';

let openTapped: (extra: NotificationExtra) => void = () => {};
let listening = false;
/** Syncs are serialised: each one cancels and re-schedules the whole pending set. */
let syncQueue: Promise<unknown> = Promise.resolve();

function TapAndActionListener() {
  const open = useOpenReminderTap();

  useEffect(() => {
    openTapped = open;
  });

  useEffect(() => {
    // Once per app run; a tap that started the app is delivered when the listener is added.
    if (listening) return;
    listening = true;
    void registerNotificationActionTypes();
    setupNotificationActionListeners(supabase, queryClient, (extra) => openTapped(extra));
  }, []);

  return null;
}

function ReminderSync({ userId }: { userId: string }) {
  const { data: tasks } = useTasks();
  const { data: habits } = useHabits();
  const { data: events } = useCalendarEvents();
  const { data: todayHabitLogs } = useTodayHabitLogs();
  const { data: habitAverages } = useHabitAverages();
  const lat = useUIStore((s) => s.prayerLatitude);
  const lng = useUIStore((s) => s.prayerLongitude);
  const language = useUIStore((s) => s.language);
  const privacy = useUIStore((s) => s.privacyMode);

  // The re-render on resume and at midnight also picks up the new date.
  const resumed = useResumeRevision();
  const [revision, setRevision] = useState(0);
  const today = new Date().toLocaleDateString('en-CA');

  // Drain any lockscreen Done/Skip actions executed natively while the app was closed or backgrounded.
  useEffect(() => {
    const drain = async () => {
      try {
        const res = isAndroidNative()
          ? await LifeOSAndroidBridge?.drainCompletedLockscreenActions?.()
          : Capacitor.getPlatform() === 'ios'
            ? await LifeOSIosBridge?.drainCompletedLockscreenActions?.()
            : undefined;
        if (res?.actions?.length && typeof queryClient?.invalidateQueries === 'function') {
          void queryClient.invalidateQueries({ queryKey: ['tasks'] });
          void queryClient.invalidateQueries({ queryKey: ['habits'] });
          void queryClient.invalidateQueries({ queryKey: ['habit-logs'] });
          void queryClient.invalidateQueries({ queryKey: ['prayer-logs'] });
          void queryClient.invalidateQueries({ queryKey: ['prayer-tracker'] });
        }
      } catch {
        // Older native shells or test mocks without bridge methods
      }
    };
    void drain();
  }, [resumed]);

  // Keys sit under 'prayer-tracker' so the app's prayer edits invalidate them.
  const prayerSettings = useQuery({
    queryKey: ['prayer-tracker', userId, 'settings', 'reminders'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prayer_notification_settings')
        .select('*, prayer_habit:prayer_habits(*)')
        .eq('user_id', userId);
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: todayPrayerLogs } = useQuery({
    queryKey: ['prayer-tracker', userId, 'today', today, 'reminders'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prayer_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today);
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    const bump = () => setRevision((r) => r + 1);
    const events = ['quran_plan_updated', 'storage', REMINDERS_CHANGED];
    events.forEach((name) => window.addEventListener(name, bump));
    return () => events.forEach((name) => window.removeEventListener(name, bump));
  }, []);

  // Without cached settings (offline first run) the other reminders are still scheduled.
  const settings = prayerSettings.data ?? (prayerSettings.isError ? [] : undefined);

  useEffect(() => {
    // Syncing with data still loading would cancel reminders that are about to come back.
    if (!tasks || !habits || !events || !settings) return;
    const timer = setTimeout(() => {
      syncQueue = syncQueue.then(() =>
        syncAllLocalNotifications(
          tasks,
          habits,
          events,
          settings,
          lat,
          lng,
          todayHabitLogs ?? [],
          todayPrayerLogs ?? [],
          habitAverages ?? {},
        ),
      );
    }, 350);
    return () => clearTimeout(timer);
    // `settings` is a new array on each error render; its source is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, habits, events, prayerSettings.data, prayerSettings.isError, lat, lng, todayHabitLogs, todayPrayerLogs, habitAverages, revision, resumed, language, privacy]);

  return null;
}

/** Signed out: the previous account's reminders must not keep firing. */
async function clearReminders() {
  try {
    const { notifications } = await LocalNotifications.getPending();
    if (notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
    }
    await LocalNotifications.removeAllDeliveredNotifications();
    if (isAndroidNative()) {
      await LifeOSAndroidBridge?.clearLockscreenReminders?.().catch(() => undefined);
    }
  } catch (error) {
    console.warn('Could not clear reminders', error);
  }
}

function Scheduler({ taps }: { taps: boolean }) {
  const { user, loading } = useAuth();
  const signedOut = !loading && !user;

  useEffect(() => {
    // Channels exist from the first launch, so they can be set up before any reminder.
    void ensureReminderChannels().catch((error) => console.warn('Notification channels failed', error));
  }, []);

  useEffect(() => {
    if (signedOut) syncQueue = syncQueue.then(clearReminders);
  }, [signedOut]);

  return (
    <>
      {taps && <TapAndActionListener />}
      {user && <ReminderSync userId={user.id} />}
    </>
  );
}

/** Renders nothing on web, iOS, desktop and demo builds. */
export function AndroidNotifications() {
  return isAndroidNative() && !DEMO_MODE ? <Scheduler taps /> : null;
}

/** iOS: scheduling only; App.ios registers the listeners at load and <NotificationTapRouter /> routes taps. */
export function IosNotifications() {
  return Capacitor.getPlatform() === 'ios' && !DEMO_MODE ? <Scheduler taps={false} /> : null;
}
