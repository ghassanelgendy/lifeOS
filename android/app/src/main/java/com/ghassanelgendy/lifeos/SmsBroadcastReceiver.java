package com.ghassanelgendy.lifeos;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.telephony.SmsMessage;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Intercepts incoming bank SMS alerts, filters non-financial messages on-device via {@link SmsSync},
 * posts matching transactions immediately with the user's Keystore-backed session, and enqueues
 * {@link SmsSyncWorker} (WorkManager) if the device is offline or in Doze mode.
 */
public class SmsBroadcastReceiver extends BroadcastReceiver {
    private static final ExecutorService executor = Executors.newSingleThreadExecutor();

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!"android.provider.Telephony.SMS_RECEIVED".equals(intent.getAction())) {
            return;
        }

        Bundle bundle = intent.getExtras();
        if (bundle == null) return;

        Object[] pdus = (Object[]) bundle.get("pdus");
        String format = bundle.getString("format");
        if (pdus == null || pdus.length == 0) return;

        StringBuilder fullMessage = new StringBuilder();
        String sender = "";
        long timestampMs = System.currentTimeMillis();

        for (Object pdu : pdus) {
            SmsMessage message;
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.M) {
                message = SmsMessage.createFromPdu((byte[]) pdu, format);
            } else {
                @SuppressWarnings("deprecation")
                SmsMessage legacyMsg = SmsMessage.createFromPdu((byte[]) pdu);
                message = legacyMsg;
            }
            if (message != null) {
                if (sender.isEmpty()) {
                    sender = message.getDisplayOriginatingAddress();
                    if (message.getTimestampMillis() > 0) {
                        timestampMs = message.getTimestampMillis();
                    }
                }
                fullMessage.append(message.getMessageBody());
            }
        }

        final String msgText = fullMessage.toString().trim();
        if (msgText.isEmpty()) return;

        final String finalSender = sender;
        final long finalTs = timestampMs;
        final Context appContext = context.getApplicationContext();
        final PendingResult pending = goAsync();
        executor.execute(() -> {
            try {
                SmsSync.IncomingResult res = SmsSync.handleIncoming(appContext, finalSender, msgText, finalTs);
                if (res.shouldRetry) {
                    String hash = SmsSync.dedupKey(finalSender, msgText, finalTs);
                    SmsSyncWorker.enqueue(appContext, finalSender, msgText, hash);
                }
            } finally {
                pending.finish();
            }
        });
    }
}
