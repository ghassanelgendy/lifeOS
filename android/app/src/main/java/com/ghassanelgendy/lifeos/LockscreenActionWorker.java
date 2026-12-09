package com.ghassanelgendy.lifeos;

import android.content.Context;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;

/**
 * Persists a lockscreen Done / Skip action to Supabase in the background using {@link NativeSession}.
 */
public class LockscreenActionWorker extends Worker {
    private static final String TAG = "LifeOSLockscreenWorker";

    static final String KEY_ENTITY = "entity";
    static final String KEY_ACTION = "action";
    static final String KEY_ENTITY_ID = "entity_id";
    static final String KEY_HABIT_ID = "habit_id";
    static final String KEY_DATE = "date";

    public LockscreenActionWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        String entity = getInputData().getString(KEY_ENTITY);
        String action = getInputData().getString(KEY_ACTION);
        String entityId = getInputData().getString(KEY_ENTITY_ID);
        String habitId = getInputData().getString(KEY_HABIT_ID);
        String date = getInputData().getString(KEY_DATE);

        if (entity == null || action == null || entityId == null || entityId.isEmpty()) {
            return Result.failure();
        }

        NativeSession.Auth auth = NativeSession.get(getApplicationContext());
        if (auth == null) {
            Log.w(TAG, "No native session; dropping lockscreen action");
            return Result.failure();
        }

        try {
            JSONObject rpcBody = new JSONObject();
            rpcBody.put("p_entity", entity);
            rpcBody.put("p_action", action);
            rpcBody.put("p_id", entityId);
            if (date != null && !date.isEmpty()) rpcBody.put("p_date", date);
            if (habitId != null && !habitId.isEmpty()) rpcBody.put("p_habit_id", habitId);

            Http.Response resp = Http.postJson(
                    auth.config.supabaseUrl + "/rest/v1/rpc/perform_notification_action",
                    auth.headers(),
                    rpcBody.toString()
            );

            if (resp.ok()) {
                return Result.success();
            }

            if (resp.code == 404) {
                return fallbackDirectWrite(auth, entity, action, entityId, habitId, date);
            }

            if (resp.code == 401 || resp.code == 403 || (resp.code >= 400 && resp.code < 500 && resp.code != 429)) {
                Log.w(TAG, "Lockscreen RPC rejected: " + resp.code + " " + resp.body);
                return Result.failure();
            }

            Log.w(TAG, "Lockscreen RPC transient error: " + resp.code);
            return Result.retry();
        } catch (Exception e) {
            Log.w(TAG, "Lockscreen worker network error; retrying", e);
            return Result.retry();
        }
    }

    private Result fallbackDirectWrite(
            NativeSession.Auth auth,
            String entity,
            String action,
            String entityId,
            String habitId,
            String date
    ) throws Exception {
        String nowIso = isoUtcNow();
        String effectiveDate = (date != null && !date.isEmpty()) ? date : localTodayIso();
        Map<String, String> headers = new HashMap<>(auth.headers());
        headers.put("Prefer", "return=minimal");

        if ("task".equals(entity)) {
            JSONObject body = new JSONObject();
            body.put("is_completed", true);
            body.put("is_wont_do", "skip".equals(action));
            body.put("completed_at", nowIso);
            Http.Response r = Http.patchJson(
                    auth.config.supabaseUrl + "/rest/v1/tasks?id=eq." + entityId,
                    headers,
                    body.toString()
            );
            return r.ok() ? Result.success() : (r.code >= 500 || r.code == 429 ? Result.retry() : Result.failure());
        }

        if ("habit".equals(entity)) {
            boolean ok = upsertHabitLog(auth, headers, entityId, effectiveDate, "done".equals(action), "manual", nowIso);
            return ok ? Result.success() : Result.retry();
        }

        if ("prayer".equals(entity)) {
            if (habitId != null && !habitId.isEmpty()) {
                upsertHabitLog(auth, headers, habitId, effectiveDate, "done".equals(action), "prayer", nowIso);
            }
            Map<String, String> upsertHeaders = new HashMap<>(auth.headers());
            upsertHeaders.put("Prefer", "resolution=merge-duplicates,return=minimal");
            JSONObject body = new JSONObject();
            body.put("user_id", auth.userId);
            body.put("prayer_habit_id", entityId);
            body.put("date", effectiveDate);
            body.put("status", "done".equals(action) ? "Prayed" : "Skipped");
            body.put("prayed_at", "done".equals(action) ? nowIso : JSONObject.NULL);
            body.put("updated_at", nowIso);
            Http.Response r = Http.postJson(
                    auth.config.supabaseUrl + "/rest/v1/prayer_logs?on_conflict=user_id,prayer_habit_id,date",
                    upsertHeaders,
                    body.toString()
            );
            return r.ok() ? Result.success() : (r.code >= 500 || r.code == 429 ? Result.retry() : Result.failure());
        }

        return Result.failure();
    }

    private boolean upsertHabitLog(
            NativeSession.Auth auth,
            Map<String, String> headers,
            String habitId,
            String date,
            boolean completed,
            String source,
            String nowIso
    ) throws Exception {
        Http.Response existing = Http.getJson(
                auth.config.supabaseUrl + "/rest/v1/habit_logs?habit_id=eq." + habitId + "&date=eq." + date + "&select=id&limit=1",
                auth.headers()
        );
        String existingId = null;
        if (existing.ok() && existing.body != null && existing.body.startsWith("[")) {
            JSONArray arr = new JSONArray(existing.body);
            if (arr.length() > 0) existingId = arr.getJSONObject(0).optString("id", null);
        }

        JSONObject body = new JSONObject();
        body.put("completed", completed);
        body.put("source", source);
        body.put("completed_at", completed ? nowIso : JSONObject.NULL);

        if (existingId != null && !existingId.isEmpty()) {
            Http.Response patch = Http.patchJson(
                    auth.config.supabaseUrl + "/rest/v1/habit_logs?id=eq." + existingId,
                    headers,
                    body.toString()
            );
            return patch.ok();
        }

        body.put("habit_id", habitId);
        body.put("user_id", auth.userId);
        body.put("date", date);
        Http.Response ins = Http.postJson(auth.config.supabaseUrl + "/rest/v1/habit_logs", headers, body.toString());
        return ins.ok();
    }

    private static String isoUtcNow() {
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
        return sdf.format(new Date());
    }

    private static String localTodayIso() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }
}
