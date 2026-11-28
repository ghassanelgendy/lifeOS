package com.ghassanelgendy.lifeos;

import android.app.usage.UsageEvents;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * One screen-time sync: today's foreground time per app → delta → upload-screentime, authorised
 * with the user's own (natively refreshed) access token. Used by {@link ScreenTimeWorker} (every
 * 4h), app foreground resume, and the plugin's "Sync now". Records the outcome for the device sync UI.
 */
public final class ScreenTimeSync {
    private static final String TAG = "LifeOSScreenTimeSync";
    private static final String KEY_LAST_SYNC = "lifeos_screentime_last_sync";
    private static final String KEY_UPLOADED = "lifeos_screentime_uploaded";

    public static final String STATE_UPLOADED = "uploaded";
    public static final String STATE_NO_CHANGES = "no_changes";
    public static final String STATE_NO_PERMISSION = "no_permission";
    public static final String STATE_SIGNED_OUT = "signed_out";
    public static final String STATE_ERROR = "error";

    private ScreenTimeSync() {}

    public static synchronized JSONObject run(Context context) {
        return run(context, false);
    }

    public static synchronized JSONObject run(Context context, boolean force) {
        JSONObject result;
        try {
            result = runInner(context, force);
        } catch (Exception e) {
            Log.e(TAG, "Screen time sync failed", e);
            result = status(STATE_ERROR, 0, 0, e.getClass().getSimpleName());
        }
        NativeConfig.prefs(context).edit().putString(KEY_LAST_SYNC, result.toString()).apply();
        return result;
    }

    public static JSONObject lastStatus(Context context) {
        String raw = NativeConfig.prefs(context).getString(KEY_LAST_SYNC, null);
        if (raw == null) return null;
        try { return new JSONObject(raw); } catch (Exception e) { return null; }
    }

    /** Sign-out: forget what was uploaded for the previous user. */
    public static void clear(Context context) {
        NativeConfig.prefs(context).edit().remove(KEY_LAST_SYNC).remove(KEY_UPLOADED).apply();
    }

    private static JSONObject runInner(Context context, boolean force) throws Exception {
        if (!ScreenTimeWorker.hasUsageStatsPermission(context)) {
            return status(STATE_NO_PERMISSION, 0, 0, null);
        }
        NativeSession.Auth auth = NativeSession.get(context);
        if (auth == null || auth.userId == null) {
            return status(STATE_SIGNED_OUT, 0, 0, null);
        }

        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, 0);
        cal.set(Calendar.MINUTE, 0);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        long start = cal.getTimeInMillis();
        long now = System.currentTimeMillis();

        UsageStatsManager usm = (UsageStatsManager) context.getSystemService(Context.USAGE_STATS_SERVICE);
        if (usm == null) return status(STATE_ERROR, 0, 0, "UsageStatsManager unavailable");

        List<UsageAggregator.Event> events = new ArrayList<>();
        UsageEvents ue = usm.queryEvents(start, now);
        UsageEvents.Event ev = new UsageEvents.Event();
        while (ue != null && ue.hasNextEvent()) {
            ue.getNextEvent(ev);
            events.add(new UsageAggregator.Event(ev.getPackageName(), ev.getEventType(), ev.getTimeStamp()));
        }
        Map<String, UsageAggregator.AppUsage> usage = UsageAggregator.aggregate(events, start, now);

        PackageManager pm = context.getPackageManager();
        List<ScreenTimePayload.App> apps = new ArrayList<>();
        for (UsageAggregator.AppUsage u : usage.values()) {
            long seconds = u.foregroundMs / 1000;
            if (seconds < 1) continue;
            // Skip non-launchable system components (System UI, IME, launcher overlays).
            if (pm.getLaunchIntentForPackage(u.packageName) == null) continue;
            apps.add(new ScreenTimePayload.App(label(pm, u.packageName), u.packageName, seconds,
                    Math.max(1, u.sessions), u.firstMs, u.lastMs));
        }

        // OEM fallback: some Android ROMs (MIUI/HyperOS/OneUI) prune UsageEvents aggressively or
        // right after Usage Access is first granted. Fall back to INTERVAL_DAILY buckets only when
        // the event stream yields zero launchable apps.
        if (apps.isEmpty()) {
            List<UsageStats> stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, start, now);
            if (stats != null && !stats.isEmpty()) {
                Map<String, UsageStats> byPkg = new LinkedHashMap<>();
                for (UsageStats s : stats) {
                    if (s == null || s.getPackageName() == null) continue;
                    if (s.getLastTimeUsed() < start) continue;
                    if (s.getTotalTimeInForeground() < 1000) continue;
                    UsageStats prev = byPkg.get(s.getPackageName());
                    if (prev == null || s.getTotalTimeInForeground() > prev.getTotalTimeInForeground()) {
                        byPkg.put(s.getPackageName(), s);
                    }
                }
                for (UsageStats s : byPkg.values()) {
                    String pkg = s.getPackageName();
                    if (pm.getLaunchIntentForPackage(pkg) == null) continue;
                    long seconds = s.getTotalTimeInForeground() / 1000;
                    if (seconds < 1) continue;
                    long firstMs = Math.max(start, s.getFirstTimeStamp());
                    long lastMs = Math.min(now, Math.max(firstMs, s.getLastTimeUsed()));
                    apps.add(new ScreenTimePayload.App(label(pm, pkg), pkg, seconds, 1, firstMs, lastMs));
                }
            }
        }

        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(now));
        String time = new SimpleDateFormat("HH:mm", Locale.US).format(new Date(now));
        SharedPreferences prefs = NativeConfig.prefs(context);
        JSONObject uploadedDoc = parse(prefs.getString(KEY_UPLOADED, null));
        JSONObject uploaded = today.equals(uploadedDoc.optString("date")) ? uploadedDoc.optJSONObject("apps") : null;
        if (uploaded == null || !auth.userId.equals(uploadedDoc.optString("user_id"))) uploaded = new JSONObject();

        List<ScreenTimePayload.App> changed = force
                ? changedForManualSync(apps, uploaded)
                : ScreenTimePayload.changedSince(apps, uploaded);
        if (changed.isEmpty()) return status(STATE_NO_CHANGES, 0, 0, null);

        JSONObject payload = ScreenTimePayload.build(auth.userId, deviceId(), today, time, apps.size(), changed);
        Http.Response res = Http.postJson(auth.config.supabaseUrl + "/functions/v1/upload-screentime",
                auth.headers(), payload.toString());
        if (!res.ok()) {
            Log.w(TAG, "upload-screentime HTTP " + res.code);
            return status(STATE_ERROR, 0, res.code, "HTTP " + res.code);
        }

        for (ScreenTimePayload.App a : changed) uploaded.put(a.packageName, a.totalSeconds);
        prefs.edit().putString(KEY_UPLOADED, new JSONObject()
                .put("date", today).put("user_id", auth.userId).put("apps", uploaded).toString()).apply();
        Log.i(TAG, "Uploaded " + changed.size() + " app(s), HTTP " + res.code);
        return status(STATE_UPLOADED, changed.size(), res.code, null);
    }

    /** Manual "Sync Now" uses a smaller 5s delta so users see immediate updates. */
    private static List<ScreenTimePayload.App> changedForManualSync(List<ScreenTimePayload.App> apps, JSONObject uploaded) {
        List<ScreenTimePayload.App> out = new ArrayList<>();
        for (ScreenTimePayload.App a : apps) {
            long prev = uploaded != null ? uploaded.optLong(a.packageName, -1) : -1;
            if (prev < 0 || a.totalSeconds - prev >= 5) out.add(a);
        }
        return out;
    }

    private static JSONObject status(String state, int apps, int http, String message) {
        JSONObject o = new JSONObject();
        try {
            o.put("at", System.currentTimeMillis());
            o.put("state", state);
            o.put("ok", STATE_UPLOADED.equals(state) || STATE_NO_CHANGES.equals(state));
            o.put("appsUploaded", apps);
            if (http > 0) o.put("httpStatus", http);
            if (message != null) o.put("message", message);
        } catch (Exception ignored) {}
        return o;
    }

    private static JSONObject parse(String raw) {
        if (raw == null) return new JSONObject();
        try { return new JSONObject(raw); } catch (Exception e) { return new JSONObject(); }
    }

    private static String label(PackageManager pm, String pkg) {
        try {
            ApplicationInfo info = pm.getApplicationInfo(pkg, 0);
            CharSequence l = pm.getApplicationLabel(info);
            if (l != null && l.length() > 0) return l.toString();
        } catch (PackageManager.NameNotFoundException ignored) {}
        return pkg;
    }

    /** Stable across reinstalls, so a reinstall doesn't split one day into two device rows. */
    private static String deviceId() {
        String m = (Build.MANUFACTURER + " " + Build.MODEL).trim();
        return m.isEmpty() ? "android" : m;
    }
}
