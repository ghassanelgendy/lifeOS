package com.ghassanelgendy.lifeos;

import android.Manifest;
import android.app.AppOpsManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Process;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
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
            if (appOps == null) return false;
            int mode;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                mode = appOps.unsafeCheckOpNoThrow(
                        AppOpsManager.OPSTR_GET_USAGE_STATS,
                        Process.myUid(),
                        context.getPackageName()
                );
            } else {
                @SuppressWarnings("deprecation")
                int legacyMode = appOps.checkOpNoThrow(
                        AppOpsManager.OPSTR_GET_USAGE_STATS,
                        Process.myUid(),
                        context.getPackageName()
                );
                mode = legacyMode;
            }
            if (mode == AppOpsManager.MODE_DEFAULT) {
                return ContextCompat.checkSelfPermission(context, Manifest.permission.PACKAGE_USAGE_STATS)
                        == PackageManager.PERMISSION_GRANTED;
            }
            return mode == AppOpsManager.MODE_ALLOWED;
        } catch (Exception e) {
            return false;
        }
    }

    @NonNull
    @Override
    public Result doWork() {
        JSONObject res = ScreenTimeSync.run(getApplicationContext(), false);
        // Network/server errors retry with WorkManager backoff; permission/sign-out states don't.
        if (ScreenTimeSync.STATE_ERROR.equals(res.optString("state")) && getRunAttemptCount() < 3) {
            return Result.retry();
        }
        return Result.success();
    }
}
