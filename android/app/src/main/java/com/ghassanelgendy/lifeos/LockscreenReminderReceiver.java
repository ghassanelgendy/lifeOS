package com.ghassanelgendy.lifeos;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.util.Log;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

/**
 * Fires scheduled task, habit, and prayer notifications with PendingIntent.getBroadcast action
 * buttons (Done / Skip / Snooze) so lockscreen actions execute silently without opening the app.
 */
public class LockscreenReminderReceiver extends BroadcastReceiver {
    private static final String TAG = "LifeOSLockscreenNotif";

    static final String EXTRA_NOTIF_ID = "notif_id";
    static final String EXTRA_ENTITY = "entity";
    static final String EXTRA_ENTITY_ID = "entity_id";
    static final String EXTRA_HABIT_ID = "habit_id";
    static final String EXTRA_DATE = "date";
    static final String EXTRA_TITLE = "title";
    static final String EXTRA_BODY = "body";
    static final String EXTRA_CHANNEL_ID = "channel_id";
    static final String EXTRA_ROUTE = "route";

    @Override
    public void onReceive(Context context, Intent intent) {
        Context app = context.getApplicationContext();
        NotificationManagerCompat nm = NotificationManagerCompat.from(app);
        if (!nm.areNotificationsEnabled()) return;

        int notifId = intent.getIntExtra(EXTRA_NOTIF_ID, (int) (System.currentTimeMillis() & 0x7FFFFFFF));
        String entity = nonNull(intent.getStringExtra(EXTRA_ENTITY), "task");
        String entityId = nonNull(intent.getStringExtra(EXTRA_ENTITY_ID), "");
        String habitId = nonNull(intent.getStringExtra(EXTRA_HABIT_ID), "");
        String date = nonNull(intent.getStringExtra(EXTRA_DATE), "");
        String title = nonNull(intent.getStringExtra(EXTRA_TITLE), "lifeOS");
        String body = nonNull(intent.getStringExtra(EXTRA_BODY), "");
        String channelId = nonNull(intent.getStringExtra(EXTRA_CHANNEL_ID), "tasks");
        String route = nonNull(intent.getStringExtra(EXTRA_ROUTE), "/dashboard");

        if (entityId.isEmpty()) return;

        ensureChannel(app, channelId);

        LockscreenReminderStore.Labels labels = LockscreenReminderStore.loadLabels(app);
        boolean privacyPrivate = LockscreenReminderStore.isPrivacyPrivate(app);

        String deepPath = route.startsWith("/") ? route.substring(1) : route;
        Intent tapIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("lifeos://" + deepPath), app, MainActivity.class);
        tapIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
                app,
                notifId,
                tapIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        PendingIntent donePi = actionPendingIntent(app, notifId, 1, "done", entity, entityId, habitId, date, title, body, channelId, route);
        PendingIntent skipPi = actionPendingIntent(app, notifId, 2, "skip", entity, entityId, habitId, date, title, body, channelId, route);
        PendingIntent snoozePi = actionPendingIntent(app, notifId, 3, "snooze", entity, entityId, habitId, date, title, body, channelId, route);

        NotificationCompat.Action doneAction = new NotificationCompat.Action.Builder(0, labels.done, donePi)
                .setShowsUserInterface(false)
                .setAuthenticationRequired(false)
                .build();
        NotificationCompat.Action skipAction = new NotificationCompat.Action.Builder(0, labels.skip, skipPi)
                .setShowsUserInterface(false)
                .setAuthenticationRequired(false)
                .build();
        String snoozeLabel = "task".equals(entity) ? labels.postpone : labels.snooze5;
        NotificationCompat.Action snoozeAction = new NotificationCompat.Action.Builder(0, snoozeLabel, snoozePi)
                .setShowsUserInterface(false)
                .setAuthenticationRequired(false)
                .build();

        NotificationCompat.Builder builder = new NotificationCompat.Builder(app, channelId)
                .setSmallIcon(R.drawable.ic_stat_lifeos)
                .setContentTitle(title)
                .setContentText(body)
                .setContentIntent(contentIntent)
                .setAutoCancel(true)
                .setVisibility(privacyPrivate ? NotificationCompat.VISIBILITY_PRIVATE : NotificationCompat.VISIBILITY_PUBLIC)
                .addAction(doneAction)
                .addAction(skipAction)
                .addAction(snoozeAction);

        try {
            nm.notify(notifId, builder.build());
        } catch (SecurityException e) {
            Log.w(TAG, "Notification permission not granted", e);
        }
    }

    private static PendingIntent actionPendingIntent(
            Context context,
            int notifId,
            int salt,
            String action,
            String entity,
            String entityId,
            String habitId,
            String date,
            String title,
            String body,
            String channelId,
            String route
    ) {
        Intent i = new Intent(context, LockscreenActionReceiver.class);
        i.setAction("com.ghassanelgendy.lifeos.LOCKSCREEN_ACTION." + action + "." + notifId);
        i.putExtra(LockscreenActionReceiver.EXTRA_ACTION, action);
        i.putExtra(EXTRA_NOTIF_ID, notifId);
        i.putExtra(EXTRA_ENTITY, entity);
        i.putExtra(EXTRA_ENTITY_ID, entityId);
        i.putExtra(EXTRA_HABIT_ID, habitId);
        i.putExtra(EXTRA_DATE, date);
        i.putExtra(EXTRA_TITLE, title);
        i.putExtra(EXTRA_BODY, body);
        i.putExtra(EXTRA_CHANNEL_ID, channelId);
        i.putExtra(EXTRA_ROUTE, route);

        int reqCode = (notifId * 31 + salt) & 0x7FFFFFFF;
        return PendingIntent.getBroadcast(
                context,
                reqCode,
                i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static void ensureChannel(Context context, String channelId) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null || manager.getNotificationChannel(channelId) != null) return;
        String name = "prayers".equals(channelId) ? "Prayers" : "habits".equals(channelId) ? "Habits" : "Tasks and events";
        int imp = "habits".equals(channelId) ? NotificationManager.IMPORTANCE_DEFAULT : NotificationManager.IMPORTANCE_HIGH;
        NotificationChannel ch = new NotificationChannel(channelId, name, imp);
        ch.enableVibration(true);
        ch.setLockscreenVisibility(NotificationCompat.VISIBILITY_PRIVATE);
        manager.createNotificationChannel(ch);
    }

    private static String nonNull(String s, String fallback) {
        return s != null ? s : fallback;
    }
}
