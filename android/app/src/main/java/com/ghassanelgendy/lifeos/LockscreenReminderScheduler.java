package com.ghassanelgendy.lifeos;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/** Schedules and cancels native AlarmManager reminders for task, habit, and prayer lockscreen actions. */
final class LockscreenReminderScheduler {
    private LockscreenReminderScheduler() {}

    static synchronized void sync(Context context, JSONArray reminders, JSONObject labels, boolean privacyPrivate) {
        Context app = context.getApplicationContext();
        cancelAllAlarms(app);
        LockscreenReminderStore.saveReminders(app, reminders, labels, privacyPrivate);
        scheduleAll(app, reminders);
    }

    static synchronized void cancelAll(Context context) {
        Context app = context.getApplicationContext();
        cancelAllAlarms(app);
        LockscreenReminderStore.clearReminders(app);
    }

    static synchronized void rescheduleAllFromStore(Context context) {
        Context app = context.getApplicationContext();
        JSONArray stored = LockscreenReminderStore.loadReminders(app);
        scheduleAll(app, stored);
    }

    static void scheduleSnooze(
            Context context,
            int notifId,
            String entity,
            String entityId,
            String habitId,
            String date,
            String title,
            String body,
            String channelId,
            String route,
            int delayMinutes
    ) {
        Context app = context.getApplicationContext();
        long triggerAtMs = System.currentTimeMillis() + (long) delayMinutes * 60_000L;
        int snoozeId = (notifId + ("task".equals(entity) ? 100000 : "prayer".equals(entity) ? 200000 : 300000)) & 0x7FFFFFFF;
        Intent intent = buildReminderIntent(app, snoozeId, entity, entityId, habitId, date, title, body, channelId, route);
        PendingIntent pi = PendingIntent.getBroadcast(
                app,
                snoozeId,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        scheduleAlarm(app, triggerAtMs, pi);
    }

    private static void scheduleAll(Context context, JSONArray reminders) {
        if (reminders == null) return;
        long now = System.currentTimeMillis();
        for (int i = 0; i < reminders.length(); i++) {
            JSONObject r = reminders.optJSONObject(i);
            if (r == null) continue;
            long triggerAtMs = r.optLong("triggerAtMs", 0L);
            if (triggerAtMs <= now) continue;
            int id = r.optInt("id", i + 1);
            Intent intent = buildReminderIntent(
                    context,
                    id,
                    r.optString("entity", "task"),
                    r.optString("entityId", ""),
                    r.optString("habitId", ""),
                    r.optString("date", ""),
                    r.optString("title", "lifeOS"),
                    r.optString("body", ""),
                    r.optString("channelId", "tasks"),
                    r.optString("route", "/dashboard")
            );
            PendingIntent pi = PendingIntent.getBroadcast(
                    context,
                    id,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            scheduleAlarm(context, triggerAtMs, pi);
        }
    }

    private static void cancelAllAlarms(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        JSONArray old = LockscreenReminderStore.loadReminders(context);
        for (int i = 0; i < old.length(); i++) {
            JSONObject r = old.optJSONObject(i);
            if (r == null) continue;
            int id = r.optInt("id", i + 1);
            Intent intent = new Intent(context, LockscreenReminderReceiver.class);
            PendingIntent pi = PendingIntent.getBroadcast(
                    context,
                    id,
                    intent,
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
            );
            if (pi != null) {
                am.cancel(pi);
                pi.cancel();
            }
        }
    }

    private static void scheduleAlarm(Context context, long triggerAtMs, PendingIntent pi) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        boolean exactAllowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
        if (exactAllowed) {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
        }
    }

    private static Intent buildReminderIntent(
            Context context,
            int id,
            String entity,
            String entityId,
            String habitId,
            String date,
            String title,
            String body,
            String channelId,
            String route
    ) {
        Intent intent = new Intent(context, LockscreenReminderReceiver.class);
        intent.putExtra(LockscreenReminderReceiver.EXTRA_NOTIF_ID, id);
        intent.putExtra(LockscreenReminderReceiver.EXTRA_ENTITY, entity);
        intent.putExtra(LockscreenReminderReceiver.EXTRA_ENTITY_ID, entityId);
        intent.putExtra(LockscreenReminderReceiver.EXTRA_HABIT_ID, habitId);
        intent.putExtra(LockscreenReminderReceiver.EXTRA_DATE, date);
        intent.putExtra(LockscreenReminderReceiver.EXTRA_TITLE, title);
        intent.putExtra(LockscreenReminderReceiver.EXTRA_BODY, body);
        intent.putExtra(LockscreenReminderReceiver.EXTRA_CHANNEL_ID, channelId);
        intent.putExtra(LockscreenReminderReceiver.EXTRA_ROUTE, route);
        return intent;
    }
}
