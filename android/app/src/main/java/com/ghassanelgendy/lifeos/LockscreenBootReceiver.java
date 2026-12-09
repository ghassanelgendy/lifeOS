package com.ghassanelgendy.lifeos;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Re-schedules persisted lockscreen alarms after device reboot or time/timezone changes. */
public class LockscreenBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            LockscreenReminderScheduler.rescheduleAllFromStore(context.getApplicationContext());
        }
    }
}
