package com.ghassanelgendy.lifeos;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

/** Persists scheduled lockscreen reminders, localized button labels, and completed background actions. */
final class LockscreenReminderStore {
    private static final String PREFS = "LifeOSLockscreenReminders";
    private static final String KEY_REMINDERS = "reminders_json";
    private static final String KEY_LABELS = "labels_json";
    private static final String KEY_PRIVACY = "privacy_private";
    private static final String KEY_COMPLETED = "completed_actions_json";

    static final class Labels {
        final String done;
        final String skip;
        final String postpone;
        final String snooze5;

        Labels(String done, String skip, String postpone, String snooze5) {
            this.done = done;
            this.skip = skip;
            this.postpone = postpone;
            this.snooze5 = snooze5;
        }
    }

    private LockscreenReminderStore() {}

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static synchronized void saveReminders(Context context, JSONArray reminders, JSONObject labels, boolean privacyPrivate) {
        prefs(context).edit()
                .putString(KEY_REMINDERS, reminders != null ? reminders.toString() : "[]")
                .putString(KEY_LABELS, labels != null ? labels.toString() : "{}")
                .putBoolean(KEY_PRIVACY, privacyPrivate)
                .apply();
    }

    static synchronized JSONArray loadReminders(Context context) {
        String raw = prefs(context).getString(KEY_REMINDERS, "[]");
        try {
            return new JSONArray(raw);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    static synchronized void clearReminders(Context context) {
        prefs(context).edit()
                .remove(KEY_REMINDERS)
                .apply();
    }

    static synchronized Labels loadLabels(Context context) {
        String raw = prefs(context).getString(KEY_LABELS, "{}");
        try {
            JSONObject obj = new JSONObject(raw);
            return new Labels(
                    obj.optString("done", "Done"),
                    obj.optString("skip", "Skip"),
                    obj.optString("postpone", "Postpone 1h"),
                    obj.optString("snooze5", "+5 mins")
            );
        } catch (Exception e) {
            return new Labels("Done", "Skip", "Postpone 1h", "+5 mins");
        }
    }

    static synchronized boolean isPrivacyPrivate(Context context) {
        return prefs(context).getBoolean(KEY_PRIVACY, false);
    }

    static synchronized void recordCompleted(Context context, String entity, String action, String id, String date) {
        JSONArray arr = loadCompleted(context);
        try {
            JSONObject item = new JSONObject();
            item.put("entity", entity);
            item.put("action", action);
            item.put("id", id);
            if (date != null && !date.isEmpty()) item.put("date", date);
            arr.put(item);
            // Bound stored history
            if (arr.length() > 100) {
                JSONArray trimmed = new JSONArray();
                for (int i = arr.length() - 100; i < arr.length(); i++) {
                    trimmed.put(arr.get(i));
                }
                arr = trimmed;
            }
            prefs(context).edit().putString(KEY_COMPLETED, arr.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    static synchronized JSONArray drainCompleted(Context context) {
        JSONArray current = loadCompleted(context);
        prefs(context).edit().remove(KEY_COMPLETED).apply();
        return current;
    }

    private static JSONArray loadCompleted(Context context) {
        String raw = prefs(context).getString(KEY_COMPLETED, "[]");
        try {
            return new JSONArray(raw);
        } catch (Exception e) {
            return new JSONArray();
        }
    }
}
