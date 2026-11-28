package com.ghassanelgendy.lifeos;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.telephony.SmsMessage;
import android.util.Log;

import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Intercepts incoming bank SMS alerts and posts them to the LifeOS Supabase Edge Function
 * `/functions/v1/process-sms`, authorised with the user's natively refreshed session
 * ({@link NativeSession}). On-device parsing is T-012.
 */
public class SmsBroadcastReceiver extends BroadcastReceiver {
    private static final String TAG = "LifeOSSmsReceiver";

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

        for (Object pdu : pdus) {
            SmsMessage message;
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.M) {
                message = SmsMessage.createFromPdu((byte[]) pdu, format);
            } else {
                message = SmsMessage.createFromPdu((byte[]) pdu);
            }
            if (message != null) {
                if (sender.isEmpty()) {
                    sender = message.getDisplayOriginatingAddress();
                }
                fullMessage.append(message.getMessageBody());
            }
        }

        final String msgText = fullMessage.toString().trim();
        if (msgText.isEmpty()) return;

        final String finalSender = sender;
        final Context appContext = context.getApplicationContext();
        final PendingResult pending = goAsync();
        executor.execute(() -> {
            try {
                NativeSession.Auth auth = NativeSession.get(appContext);
                if (auth == null || auth.userId == null) {
                    Log.w(TAG, "Not signed in. SMS not sent to LifeOS.");
                    return;
                }
                postSmsToLifeOS(auth, finalSender, msgText);
            } finally {
                pending.finish();
            }
        });
    }

    private void postSmsToLifeOS(NativeSession.Auth auth, String sender, String message) {
        try {
            JSONObject json = new JSONObject();
            json.put("message", message);
            json.put("user_id", auth.userId);
            json.put("sender", sender);
            json.put("rawSms", message);

            JSONObject deviceInfo = new JSONObject();
            deviceInfo.put("platform", "android");
            deviceInfo.put("source", "native_broadcast_receiver");
            json.put("deviceInfo", deviceInfo);

            Http.Response res = Http.postJson(auth.config.supabaseUrl + "/functions/v1/process-sms",
                    auth.headers(), json.toString());
            Log.i(TAG, "Posted SMS to LifeOS. Status code: " + res.code);
        } catch (Exception e) {
            Log.e(TAG, "Failed to post SMS to LifeOS", e);
        }
    }
}
