package com.ghassanelgendy.lifeos;

import android.app.AppOpsManager;
import android.content.Context;
import android.os.Process;

import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONObject;

/**
 * Periodic (4h, network-constrained) WorkManager job: uploads today's screen-time delta through
 * {@link ScreenTimeSync}, authorised with the user's natively refreshed session.
 */
public class ScreenTimeWorker extends Worker {
    public ScreenTimeWorker(@NonNull Context context, @NonNull WorkerParameters workerParams) {
        super(context, workerParams);
    }

    public static boolean hasUsageStatsPermission(Context context) {
        try {
            AppOpsManager appOps = (AppOpsManager) context.getSystemService(Context.APP_OPS_SERVICE);
            @SuppressWarnings("deprecation")
            int mode = appOps.checkOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    Process.myUid(),
                    context.getPackageName()
            );
            return mode == AppOpsManager.MODE_ALLOWED;
        } catch (Exception e) {
            return false;
        }
    }

    @NonNull
    @Override
    public Result doWork() {
        JSONObject res = ScreenTimeSync.run(getApplicationContext());
        // Network/server errors retry with WorkManager backoff; permission/sign-out states don't.
        if (ScreenTimeSync.STATE_ERROR.equals(res.optString("state")) && getRunAttemptCount() < 3) {
            return Result.retry();
        }
        return Result.success();
    }
}
