/**
 * Android APK: keeps the phone's reminders in step with the app's data, using the same
 * `syncAllLocalNotifications` as iOS. It re-syncs when that data changes and when the app resumes
 * (new day, permission just allowed). Nothing polls and a resume alone fetches nothing new until
 * the date changes. Renders nothing; must be inside the Router.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { App as CapacitorApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { useAuth } from '../hooks/useAuth';
import { useTasks } from '../hooks/useTasks';
import { useHabits, useTodayHabitLogs, useHabitAverages } from '../hooks/useHabits';
import { useCalendarEvents } from '../hooks/useCalendar';
import { useUIStore } from '../stores/useUIStore';
import { supabase } from '../lib/supabase';
import { queryClient } from '../lib/queryClient';
import { isAndroidNative } from '../lib/androidAuth';
import { ensureReminderChannels, routeForExtra, type NotificationExtra } from '../lib/androidNotifications';
import {
  registerNotificationActionTypes,
  setupNotificationActionListeners,
  syncAllLocalNotifications,
} from '../lib/nativeBridge';
import { DEMO_MODE } from '../lib/demo/demoMode';

let openTapped: (extra: NotificationExtra) => void = () => {};
let listening = false;
/** Syncs are serialised: each one cancels and re-schedules the whole pending set. */
let syncQueue: Promise<unknown> = Promise.resolve();

function TapAndActionListener() {
  const navigate = useNavigate();

  useEffect(() => {
    openTapped = (extra) => {
      const route = routeForExtra(extra);
      if (route.startsWith('/quran') && window.location.pathname === '/quran') {
        // The open reader only re-reads its target from this event.
        window.dispatchEvent(
          new CustomEvent('lifeos:openQuran', {
            detail: {
              page: extra.quranPage,
              surah: extra.quranSurah,
              mode: extra.quranMode,
              tab: 'reader',
            },
          }),
        );
        return;
      }
      navigate(route);
    };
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

  // Bumped on resume and Quran plan changes; the re-render also picks up a new date.
  const [revision, setRevision] = useState(0);
  const today = new Date().toLocaleDateString('en-CA');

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
    const resume = CapacitorApp.addListener('resume', bump);
    window.addEventListener('quran_plan_updated', bump);
    return () => {
      void resume.then((l) => l.remove());
      window.removeEventListener('quran_plan_updated', bump);
    };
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
  }, [tasks, habits, events, prayerSettings.data, prayerSettings.isError, lat, lng, todayHabitLogs, todayPrayerLogs, habitAverages, revision]);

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
  } catch (error) {
    console.warn('Could not clear reminders', error);
  }
}

function Scheduler() {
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
      <TapAndActionListener />
      {user && <ReminderSync userId={user.id} />}
    </>
  );
}

/** Renders nothing on web, iOS, desktop and demo builds. */
export function AndroidNotifications() {
  return isAndroidNative() && !DEMO_MODE ? <Scheduler /> : null;
}
