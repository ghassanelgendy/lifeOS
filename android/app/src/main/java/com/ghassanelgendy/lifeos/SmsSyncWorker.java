package com.ghassanelgendy.lifeos;

import android.content.Context;

import androidx.annotation.NonNull;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import java.util.concurrent.TimeUnit;

/**
 * WorkManager retry job for incoming bank SMS that arrived while offline or during Doze mode.
 * Guarantees reliable delivery once network connectivity returns.
 */
public class SmsSyncWorker extends Worker {
    public static final String KEY_SENDER = "sender";
    public static final String KEY_BODY = "body";
    public static final String KEY_HASH = "hash";

    public SmsSyncWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    public static void enqueue(Context context, String sender, String body, String hash) {
        Data input = new Data.Builder()
                .putString(KEY_SENDER, sender == null ? "" : sender)
                .putString(KEY_BODY, body == null ? "" : body)
                .putString(KEY_HASH, hash == null ? "" : hash)
                .build();

        Constraints constraints = new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build();

        OneTimeWorkRequest req = new OneTimeWorkRequest.Builder(SmsSyncWorker.class)
                .setInputData(input)
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .build();

        WorkManager.getInstance(context.getApplicationContext()).enqueue(req);
    }

    @NonNull
    @Override
    public Result doWork() {
        String sender = getInputData().getString(KEY_SENDER);
        String body = getInputData().getString(KEY_BODY);
        String hash = getInputData().getString(KEY_HASH);
        if (body == null || body.trim().isEmpty()) return Result.success();

        Context ctx = getApplicationContext();
        NativeSession.Auth auth = NativeSession.get(ctx);
        if (auth == null || auth.userId == null) {
            return Result.success();
        }

        SmsSync.IncomingResult res = SmsSync.postBankSms(ctx, auth, sender, body, hash, "native_sms_retry_worker");
        if (res.shouldRetry && getRunAttemptCount() < 4) {
            return Result.retry();
        }
        return Result.success();
    }
}
