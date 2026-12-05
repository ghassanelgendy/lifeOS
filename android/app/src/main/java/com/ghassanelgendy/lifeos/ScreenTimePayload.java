package com.ghassanelgendy.lifeos;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Builds the JSON body for `supabase/functions/upload-screentime` (root-level `apps` form).
 * Pure Java; the expected output is pinned by
 * android/app/src/test/resources/screentime-payload.expected.json, which ScreenTimePayloadTest
 * (Java) and src/lib/androidScreenTimePayload.test.ts (validated against the edge function's
 * accepted shape) both check.
 *
 * Uploads are deltas: only apps whose time grew since the last successful upload today are sent.
 * The function merges `is_cumulative` uploads with max(), so apps left out keep their row.
 */
public final class ScreenTimePayload {
    public static final String PLATFORM = "android";
    /** "mobile" makes the function treat uploads as cumulative and the dashboard count them as phone time. */
    public static final String SOURCE = "mobile";
    /** Ignore growth below this, so a "sync now" a minute later doesn't rewrite rows. */
    public static final long MIN_GROWTH_SECONDS = 30;

    public static final class App {
        public final String appName;
        public final String packageName;
        public final long totalSeconds;
        public final int sessions;
        public final long firstMs;
        public final long lastMs;
        public App(String appName, String packageName, long totalSeconds, int sessions, long firstMs, long lastMs) {
            this.appName = appName;
            this.packageName = packageName;
            this.totalSeconds = totalSeconds;
            this.sessions = sessions;
            this.firstMs = firstMs;
            this.lastMs = lastMs;
        }
    }

    private ScreenTimePayload() {}

    public static String isoUtc(long ms) {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f.format(new Date(ms));
    }

    /** Maps Android {@code ApplicationInfo.category} integers to lowercase names; unknown values return null. */
    public static String osCategoryName(int c) {
        switch (c) {
            case 0: return "game";
            case 1: return "audio";
            case 2: return "video";
            case 3: return "image";
            case 4: return "social";
            case 5: return "news";
            case 6: return "maps";
            case 7: return "productivity";
            case 8: return "accessibility";
            default: return null;
        }
    }

    /** Apps that are new or grew by at least {@link #MIN_GROWTH_SECONDS} vs. `uploaded` (pkg → seconds). */
    public static List<App> changedSince(List<App> apps, JSONObject uploaded) {
        List<App> out = new ArrayList<>();
        for (App a : apps) {
            long prev = uploaded != null ? uploaded.optLong(a.packageName, -1) : -1;
            if (prev < 0 || a.totalSeconds - prev >= MIN_GROWTH_SECONDS) out.add(a);
        }
        return out;
    }

    public static JSONObject build(String userId, String deviceId, String localDate, String localTime,
                                   int totalAppsToday, List<App> apps) throws JSONException {
        JSONArray arr = new JSONArray();
        for (App a : apps) {
            JSONObject o = new JSONObject();
            o.put("app_name", a.appName);
            o.put("process_path", a.packageName);
            o.put("total_time_seconds", a.totalSeconds);
            o.put("session_count", a.sessions);
            if (a.firstMs > 0) o.put("first_seen_at", isoUtc(a.firstMs));
            if (a.lastMs > 0) {
                o.put("last_seen_at", isoUtc(a.lastMs));
                o.put("last_active_at", isoUtc(a.lastMs));
            }
            arr.put(o);
        }
        JSONObject p = new JSONObject();
        p.put("user_id", userId);
        p.put("device_id", deviceId);
        p.put("platform", PLATFORM);
        p.put("source", SOURCE);
        p.put("is_cumulative", true);
        p.put("date", localDate);
        p.put("upload_date", localDate);
        p.put("upload_time", localTime);
        p.put("total_apps", totalAppsToday);
        p.put("apps", arr);
        return p;
    }
}
