package com.ghassanelgendy.lifeos;

import android.content.Context;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;

import java.util.List;
import java.util.Set;

/**
 * The bank SMS waiting to be parsed, kept on the device only, encrypted in {@link SecureStore}
 * (so sign-out wipes it with the session). All access is synchronised: the receiver, the inbox
 * backfill and the WebView use it from different threads.
 */
public final class SmsStore {
    private static final String TAG = "LifeOSSmsStore";
    private static final String KEY = "lifeos_sms_queue";

    private SmsStore() {}

    /** One incoming or inbox message. */
    public static final class Message {
        final String sender;
        final String body;
        final long timestamp;

        Message(String sender, String body, long timestamp) {
            this.sender = sender;
            this.body = body;
            this.timestamp = timestamp;
        }
    }

    private static JSONArray load(Context context) {
        String raw = SecureStore.get(context, KEY);
        if (raw == null) return new JSONArray();
        try {
            return new JSONArray(raw);
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    /** Queues the candidates for the signed-in user; returns how many were new. */
    public static synchronized int add(Context context, String userId, List<Message> messages) {
        return add(context, userId, messages, "android_live");
    }

    /** Queues the candidates with an explicit capture source; returns how many were new. */
    public static synchronized int add(Context context, String userId, List<Message> messages, String source) {
        JSONArray queue = load(context);
        int added = 0;
        try {
            for (Message m : messages) {
                if (SmsQueue.isCandidate(m.sender, m.body)
                        && SmsQueue.add(queue, userId, m.sender, m.body, m.timestamp, source)) {
                    added++;
                }
            }
        } catch (JSONException e) {
            Log.e(TAG, "Could not queue SMS", e);
            return 0;
        }
        if (added > 0 && !SecureStore.put(context, KEY, queue.toString())) return 0;
        return added;
    }

    public static synchronized JSONArray pending(Context context, int limit) throws JSONException {
        return SmsQueue.head(load(context), limit);
    }

    public static synchronized boolean isEmpty(Context context) {
        return load(context).length() == 0;
    }

    public static synchronized boolean remove(Context context, Set<String> ids) throws JSONException {
        return SecureStore.put(context, KEY, SmsQueue.without(load(context), ids).toString());
    }
}
