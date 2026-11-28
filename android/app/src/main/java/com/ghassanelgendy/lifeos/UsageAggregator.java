package com.ghassanelgendy.lifeos;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Turns UsageStatsManager.queryEvents() output into per-app foreground time for one window
 * (local midnight → now). Pure Java so it is unit-tested without a device (UsageAggregatorTest).
 *
 * Event-based rather than queryUsageStats(INTERVAL_DAILY): daily buckets don't start at local
 * midnight, so they leak yesterday's usage into today.
 */
public final class UsageAggregator {
    // android.app.usage.UsageEvents.Event constants (stable public API values).
    public static final int ACTIVITY_RESUMED = 1;
    public static final int ACTIVITY_PAUSED = 2;
    public static final int SCREEN_NON_INTERACTIVE = 16;
    public static final int ACTIVITY_STOPPED = 23;
    public static final int DEVICE_SHUTDOWN = 26;

    /** Re-entering the same app within this gap (activity switch, rotation) is the same session. */
    static final long SESSION_MERGE_GAP_MS = 1000;

    public static final class Event {
        public final String packageName;
        public final int type;
        public final long timeMs;
        public Event(String packageName, int type, long timeMs) {
            this.packageName = packageName;
            this.type = type;
            this.timeMs = timeMs;
        }
    }

    public static final class AppUsage {
        public final String packageName;
        public long foregroundMs;
        public int sessions;
        public long firstMs = -1;
        public long lastMs = -1;
        AppUsage(String packageName) { this.packageName = packageName; }
    }

    private UsageAggregator() {}

    public static Map<String, AppUsage> aggregate(List<Event> events, long windowStartMs, long nowMs) {
        Map<String, AppUsage> usage = new LinkedHashMap<>();
        Map<String, Long> open = new HashMap<>();
        boolean sawForegroundEvent = false;

        for (Event e : events) {
            if (e.timeMs < windowStartMs || e.timeMs > nowMs) continue;
            switch (e.type) {
                case ACTIVITY_RESUMED: {
                    if (open.containsKey(e.packageName)) break;
                    // Only one app is in the foreground: close whatever was open without a pause.
                    closeAll(usage, open, e.timeMs);
                    AppUsage u = usageFor(usage, e.packageName);
                    if (u.lastMs < 0 || e.timeMs - u.lastMs > SESSION_MERGE_GAP_MS) u.sessions++;
                    if (u.firstMs < 0) u.firstMs = e.timeMs;
                    open.put(e.packageName, e.timeMs);
                    sawForegroundEvent = true;
                    break;
                }
                case ACTIVITY_PAUSED:
                case ACTIVITY_STOPPED: {
                    Long start = open.remove(e.packageName);
                    if (start == null) {
                        // App was already in the foreground at midnight.
                        if (sawForegroundEvent || e.type != ACTIVITY_PAUSED) break;
                        AppUsage u = usageFor(usage, e.packageName);
                        u.sessions++;
                        u.firstMs = windowStartMs;
                        start = windowStartMs;
                    }
                    sawForegroundEvent = true;
                    close(usage, e.packageName, start, e.timeMs);
                    break;
                }
                case SCREEN_NON_INTERACTIVE:
                case DEVICE_SHUTDOWN:
                    closeAll(usage, open, e.timeMs);
                    break;
                default:
                    break;
            }
        }
        closeAll(usage, open, nowMs);
        return usage;
    }

    private static AppUsage usageFor(Map<String, AppUsage> usage, String pkg) {
        AppUsage u = usage.get(pkg);
        if (u == null) {
            u = new AppUsage(pkg);
            usage.put(pkg, u);
        }
        return u;
    }

    private static void close(Map<String, AppUsage> usage, String pkg, long start, long end) {
        AppUsage u = usageFor(usage, pkg);
        u.foregroundMs += Math.max(0, end - start);
        u.lastMs = Math.max(u.lastMs, end);
    }

    private static void closeAll(Map<String, AppUsage> usage, Map<String, Long> open, long end) {
        for (Map.Entry<String, Long> o : new ArrayList<>(open.entrySet())) {
            close(usage, o.getKey(), o.getValue(), end);
        }
        open.clear();
    }
}
