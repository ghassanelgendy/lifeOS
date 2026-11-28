package com.ghassanelgendy.lifeos;

import static com.ghassanelgendy.lifeos.UsageAggregator.ACTIVITY_PAUSED;
import static com.ghassanelgendy.lifeos.UsageAggregator.ACTIVITY_RESUMED;
import static com.ghassanelgendy.lifeos.UsageAggregator.SCREEN_NON_INTERACTIVE;
import static org.junit.Assert.assertEquals;

import org.junit.Test;

import java.util.Arrays;
import java.util.Map;

public class UsageAggregatorTest {
    private static UsageAggregator.Event ev(String pkg, int type, long t) {
        return new UsageAggregator.Event(pkg, type, t);
    }

    @Test
    public void sumsResumePausePairsAndCountsSessions() {
        Map<String, UsageAggregator.AppUsage> u = UsageAggregator.aggregate(Arrays.asList(
                ev("a", ACTIVITY_RESUMED, 1000), ev("a", ACTIVITY_PAUSED, 61000),
                ev("b", ACTIVITY_RESUMED, 61500), ev("b", ACTIVITY_PAUSED, 71500),
                ev("a", ACTIVITY_RESUMED, 100000), ev("a", ACTIVITY_PAUSED, 130000)
        ), 0, 200000);
        assertEquals(90000, u.get("a").foregroundMs);
        assertEquals(2, u.get("a").sessions);
        assertEquals(1000, u.get("a").firstMs);
        assertEquals(130000, u.get("a").lastMs);
        assertEquals(10000, u.get("b").foregroundMs);
    }

    @Test
    public void activitySwitchInsideOneAppIsOneSession() {
        Map<String, UsageAggregator.AppUsage> u = UsageAggregator.aggregate(Arrays.asList(
                ev("a", ACTIVITY_RESUMED, 0), ev("a", ACTIVITY_PAUSED, 5000),
                ev("a", ACTIVITY_RESUMED, 5200), ev("a", ACTIVITY_PAUSED, 9000)
        ), 0, 10000);
        assertEquals(1, u.get("a").sessions);
        assertEquals(8800, u.get("a").foregroundMs);
    }

    @Test
    public void appOpenAtMidnightCountsFromWindowStart() {
        Map<String, UsageAggregator.AppUsage> u = UsageAggregator.aggregate(Arrays.asList(
                ev("a", ACTIVITY_PAUSED, 30000)
        ), 10000, 50000);
        assertEquals(20000, u.get("a").foregroundMs);
        assertEquals(10000, u.get("a").firstMs);
    }

    @Test
    public void screenOffAndNowCloseOpenSessions() {
        Map<String, UsageAggregator.AppUsage> u = UsageAggregator.aggregate(Arrays.asList(
                ev("a", ACTIVITY_RESUMED, 0), ev("x", SCREEN_NON_INTERACTIVE, 4000),
                ev("b", ACTIVITY_RESUMED, 6000)
        ), 0, 9000);
        assertEquals(4000, u.get("a").foregroundMs);
        assertEquals(3000, u.get("b").foregroundMs);
    }

    @Test
    public void resumeOfAnotherAppClosesAppWithMissingPause() {
        Map<String, UsageAggregator.AppUsage> u = UsageAggregator.aggregate(Arrays.asList(
                ev("a", ACTIVITY_RESUMED, 0), ev("b", ACTIVITY_RESUMED, 2000), ev("a", ACTIVITY_PAUSED, 2100),
                ev("b", ACTIVITY_PAUSED, 5000)
        ), 0, 9000);
        assertEquals(2000, u.get("a").foregroundMs);
        assertEquals(3000, u.get("b").foregroundMs);
    }
}
