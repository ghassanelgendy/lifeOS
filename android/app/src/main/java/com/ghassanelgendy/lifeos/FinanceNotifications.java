package com.ghassanelgendy.lifeos;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.Log;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

/**
 * "Bank messages waiting": bank SMS are parsed by the app's JS, so while the app isn't on screen
 * this tells the user to open it. Shows a count only, never message text.
 */
final class FinanceNotifications {
    private static final String TAG = "LifeOSFinanceNotif";
    /** Same id, name and description as REMINDER_CHANNELS in src/lib/androidNotifications.ts. */
    private static final String CHANNEL_ID = "finance";
    private static final int SMS_WAITING_ID = 0x4C4F5346;

    private FinanceNotifications() {}

    static void showSmsWaiting(Context context, int count) {
        NotificationManagerCompat manager = NotificationManagerCompat.from(context);
        if (count <= 0 || !manager.areNotificationsEnabled()) return;
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (open == null) return;
        createChannel(context);
        PendingIntent tap = PendingIntent.getActivity(context, SMS_WAITING_ID, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_lifeos)
                .setContentTitle(count == 1 ? "1 bank message waiting" : count + " bank messages waiting")
                .setContentText("Open lifeOS to add it to Finance.")
                .setContentIntent(tap)
                .setAutoCancel(true);
        if (count > 1) builder.setContentText("Open lifeOS to add them to Finance.");
        try {
            manager.notify(SMS_WAITING_ID, builder.build());
        } catch (SecurityException e) {
            Log.w(TAG, "Notifications not allowed", e);
        }
    }

    static void cancelSmsWaiting(Context context) {
        NotificationManagerCompat.from(context).cancel(SMS_WAITING_ID);
    }

    /** The app normally creates the channel; this covers an SMS arriving before it ever has. */
    private static void createChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;
        NotificationChannel channel =
                new NotificationChannel(CHANNEL_ID, "Finance", NotificationManager.IMPORTANCE_DEFAULT);
        channel.setDescription("Bank messages waiting to be added");
        channel.enableVibration(true);
        channel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PRIVATE);
        manager.createNotificationChannel(channel);
    }
}
