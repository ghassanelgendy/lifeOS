package com.ghassanelgendy.lifeos;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import androidx.core.app.NotificationManagerCompat;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.OutOfQuotaPolicy;
import androidx.work.WorkManager;

import java.util.concurrent.TimeUnit;

/**
 * Handles Done / Skip / Snooze broadcast taps from the Android lockscreen without opening the app.
 */
public class LockscreenActionReceiver extends BroadcastReceiver {
    static final String EXTRA_ACTION = "lockscreen_action";

    @Override
    public void onReceive(Context context, Intent intent) {
        Context app = context.getApplicationContext();
        int notifId = intent.getIntExtra(LockscreenReminderReceiver.EXTRA_NOTIF_ID, 0);
        if (notifId != 0) {
            NotificationManagerCompat.from(app).cancel(notifId);
        }

        String action = intent.getStringExtra(EXTRA_ACTION);
        String entity = intent.getStringExtra(LockscreenReminderReceiver.EXTRA_ENTITY);
        String entityId = intent.getStringExtra(LockscreenReminderReceiver.EXTRA_ENTITY_ID);
        String habitId = intent.getStringExtra(LockscreenReminderReceiver.EXTRA_HABIT_ID);
        String date = intent.getStringExtra(LockscreenReminderReceiver.EXTRA_DATE);
        if (action == null || entity == null || entityId == null || entityId.isEmpty()) return;

        if ("snooze".equals(action)) {
            int delayMinutes = "task".equals(entity) ? 60 : 5;
            LockscreenReminderScheduler.scheduleSnooze(
                    app,
                    notifId,
                    entity,
                    entityId,
                    habitId != null ? habitId : "",
                    date != null ? date : "",
                    intent.getStringExtra(LockscreenReminderReceiver.EXTRA_TITLE),
                    intent.getStringExtra(LockscreenReminderReceiver.EXTRA_BODY),
                    intent.getStringExtra(LockscreenReminderReceiver.EXTRA_CHANNEL_ID),
                    intent.getStringExtra(LockscreenReminderReceiver.EXTRA_ROUTE),
                    delayMinutes
            );
            return;
        }

        if (!"done".equals(action) && !"skip".equals(action)) return;

        LockscreenReminderStore.recordCompleted(app, entity, action, entityId, date);

        Data data = new Data.Builder()
                .putString(LockscreenActionWorker.KEY_ENTITY, entity)
                .putString(LockscreenActionWorker.KEY_ACTION, action)
                .putString(LockscreenActionWorker.KEY_ENTITY_ID, entityId)
                .putString(LockscreenActionWorker.KEY_HABIT_ID, habitId != null ? habitId : "")
                .putString(LockscreenActionWorker.KEY_DATE, date != null ? date : "")
                .build();

        OneTimeWorkRequest work = new OneTimeWorkRequest.Builder(LockscreenActionWorker.class)
                .setInputData(data)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
                .build();

        String uniqueName = "LockscreenAction:" + entity + ":" + entityId + ":" + (date != null ? date : "");
        WorkManager.getInstance(app).enqueueUniqueWork(uniqueName, ExistingWorkPolicy.REPLACE, work);
    }
}
