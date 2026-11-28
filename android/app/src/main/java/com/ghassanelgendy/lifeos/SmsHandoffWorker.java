package com.ghassanelgendy.lifeos;

import android.content.Context;

import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

/**
 * One-off job enqueued when a bank SMS is queued; runs once the network is available and asks a
 * running WebView to parse the queue. Parsing lives in JS, so if the app process has no WebView
 * the messages simply wait: the app drains the queue on its next start or resume.
 */
public class SmsHandoffWorker extends Worker {
    private static final String UNIQUE_WORK_NAME = "LifeOSSmsHandoff";

    public SmsHandoffWorker(@NonNull Context context, @NonNull WorkerParameters workerParams) {
        super(context, workerParams);
    }

    static void enqueue(Context context) {
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(SmsHandoffWorker.class)
                .setConstraints(new Constraints.Builder()
                        .setRequiredNetworkType(NetworkType.CONNECTED)
                        .build())
                .build();
        // KEEP: a burst of messages is handled by the one pending job.
        WorkManager.getInstance(context).enqueueUniqueWork(UNIQUE_WORK_NAME, ExistingWorkPolicy.KEEP, request);
    }

    static void cancel(Context context) {
        WorkManager.getInstance(context).cancelUniqueWork(UNIQUE_WORK_NAME);
    }

    @NonNull
    @Override
    public Result doWork() {
        if (!SmsStore.isEmpty(getApplicationContext())) {
            LifeOSAndroidBridgePlugin.notifySmsPending();
        }
        return Result.success();
    }
}
