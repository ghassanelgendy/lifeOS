package com.ghassanelgendy.lifeos;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Telephony;
import android.telephony.SmsMessage;
import android.util.Log;

import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Stores incoming bank SMS on the device ({@link SmsStore}) for the on-device parser
 * (src/lib/androidSms/). Nothing is uploaded from here.
 */
public class SmsBroadcastReceiver extends BroadcastReceiver {
    private static final String TAG = "LifeOSSmsReceiver";

    private static final ExecutorService executor = Executors.newSingleThreadExecutor();

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) {
            return;
        }

        SmsMessage[] parts = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        if (parts == null || parts.length == 0 || parts[0] == null) return;

        StringBuilder body = new StringBuilder();
        for (SmsMessage part : parts) {
            if (part != null) body.append(part.getMessageBody());
        }
        final SmsStore.Message message = new SmsStore.Message(
                parts[0].getDisplayOriginatingAddress(), body.toString(), parts[0].getTimestampMillis());

        final Context appContext = context.getApplicationContext();
        final PendingResult pending = goAsync();
        executor.execute(() -> {
            try {
                NativeConfig config = NativeConfig.load(appContext);
                if (!config.isComplete()) return; // signed out: keep nothing
                if (SmsStore.add(appContext, config.userId, Collections.singletonList(message)) > 0) {
                    SmsHandoffWorker.enqueue(appContext);
                }
            } catch (Exception e) {
                Log.e(TAG, "Failed to store SMS", e);
            } finally {
                pending.finish();
            }
        });
    }
}
