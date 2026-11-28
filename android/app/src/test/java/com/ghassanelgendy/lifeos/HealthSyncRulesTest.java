package com.ghassanelgendy.lifeos;

import org.json.JSONObject;
import org.junit.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

public class HealthSyncRulesTest {
    private static final ZoneId UTC = ZoneId.of("UTC");
    private static final Instant NOW = Instant.parse("2026-11-28T10:00:00Z");

    private static HealthSyncRules.Result result(HealthSyncRules.Outcome outcome, int count, String message) {
        return new HealthSyncRules.Result(outcome, count, message);
    }

    private static JSONObject status(HealthSyncRules.Outcome sleep, HealthSyncRules.Outcome daily) {
        Map<HealthSyncRules.Group, HealthSyncRules.Result> results = new LinkedHashMap<>();
        results.put(HealthSyncRules.Group.SLEEP, result(sleep, 3, "HTTP 500"));
        results.put(HealthSyncRules.Group.DAILY, result(daily, 2, "HTTP 500"));
        return HealthSyncRules.INSTANCE.status(results, 42L);
    }

    @Test
    public void historyStartsThirtyDaysBackAtMidnight() {
        assertEquals(Instant.parse("2026-10-30T00:00:00Z"), HealthSyncRules.INSTANCE.historyStart(NOW, UTC));
        assertEquals(30, HealthSyncRules.INSTANCE.allDates(NOW, UTC).size());
    }

    @Test
    public void onlyTouchedDatesInsideTheWindowAreRecounted() {
        Set<LocalDate> dates = HealthSyncRules.INSTANCE.datesToRecount(
                Arrays.asList(Instant.parse("2026-11-20T08:00:00Z"), Instant.parse("2026-01-01T08:00:00Z")),
                false, NOW, UTC);
        assertEquals(Collections.singleton(LocalDate.parse("2026-11-20")), dates);
        assertTrue(HealthSyncRules.INSTANCE.datesToRecount(Collections.emptyList(), false, NOW, UTC).isEmpty());
        assertEquals(7, HealthSyncRules.INSTANCE.datesToRecount(Collections.emptyList(), true, NOW, UTC).size());
    }

    @Test
    public void readsStartADayBeforeTheFirstChangeButNeverBeforeTheHistoryStart() {
        assertEquals(Instant.parse("2026-11-19T08:00:00Z"), HealthSyncRules.INSTANCE.readStart(
                Collections.singletonList(Instant.parse("2026-11-20T08:00:00Z")), NOW, UTC));
        assertEquals(Instant.parse("2026-10-30T00:00:00Z"),
                HealthSyncRules.INSTANCE.readStart(Collections.emptyList(), NOW, UTC));
    }

    @Test
    public void onlyAMissingTableCountsAsPendingDatabase() {
        assertTrue(HealthSyncRules.INSTANCE.isMissingTable(404, "{\"code\":\"PGRST205\"}"));
        assertTrue(HealthSyncRules.INSTANCE.isMissingTable(404, "{\"code\":\"42P01\"}"));
        assertFalse(HealthSyncRules.INSTANCE.isMissingTable(404, "not found"));
        assertFalse(HealthSyncRules.INSTANCE.isMissingTable(401, "PGRST205"));
    }

    @Test
    public void overallStatePrefersErrorsThenPendingDatabase() throws Exception {
        HealthSyncRules.Outcome up = HealthSyncRules.Outcome.UPLOADED;
        HealthSyncRules.Outcome same = HealthSyncRules.Outcome.NO_CHANGES;
        HealthSyncRules.Outcome none = HealthSyncRules.Outcome.NO_PERMISSION;

        JSONObject pending = status(up, HealthSyncRules.Outcome.PENDING_DATABASE);
        assertEquals("pending_database", pending.getString("state"));
        assertEquals(3, pending.getJSONObject("uploaded").getInt("sleep"));
        assertEquals(0, pending.getJSONObject("uploaded").getInt("daily"));
        assertEquals("daily", pending.getJSONArray("pending").getString(0));

        JSONObject failed = status(HealthSyncRules.Outcome.ERROR, up);
        assertEquals("error", failed.getString("state"));
        assertEquals("HTTP 500", failed.getString("message"));
        assertFalse(failed.getBoolean("ok"));

        assertEquals("uploaded", status(up, none).getString("state"));
        assertEquals("no_changes", status(same, none).getString("state"));
        assertEquals("no_permission", status(none, none).getString("state"));
        assertTrue(status(same, same).getBoolean("ok"));
    }
}
