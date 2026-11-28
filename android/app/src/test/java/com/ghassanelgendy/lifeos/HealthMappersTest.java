package com.ghassanelgendy.lifeos;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

import java.io.InputStream;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Scanner;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

public class HealthMappersTest {
    private static final String USER = "11111111-2222-3333-4444-555555555555";
    private static final ZoneId CAIRO = ZoneId.of("Africa/Cairo");

    // androidx.health.connect.client.records.SleepSessionRecord.STAGE_TYPE_*
    private static final int UNKNOWN = 0, AWAKE = 1, SLEEPING = 2, OUT_OF_BED = 3, LIGHT = 4, DEEP = 5, REM = 6,
            AWAKE_IN_BED = 7;

    private static Instant at(String iso) {
        return Instant.parse(iso);
    }

    private static HealthMappers.Stage stage(String start, String end, int type) {
        return new HealthMappers.Stage(at(start), at(end), type);
    }

    private static HealthMappers.Sleep sleep(String start, String end, HealthMappers.Stage... stages) {
        return new HealthMappers.Sleep(at(start), at(end), Arrays.asList(stages));
    }

    private static List<JSONObject> exampleSegments() {
        return HealthMappers.INSTANCE.sleepSegments(Collections.singletonList(sleep(
                "2026-11-27T21:00:00Z", "2026-11-27T22:30:00Z",
                stage("2026-11-27T21:00:00.500Z", "2026-11-27T21:30:00Z", LIGHT),
                stage("2026-11-27T21:30:00Z", "2026-11-27T22:15:00Z", DEEP),
                stage("2026-11-27T22:15:00Z", "2026-11-27T22:30:00Z", REM))));
    }

    /** The fixtures are also checked against the edge function and APPROVALS SQL by Vitest. */
    private void assertMatchesFixture(String key, Object actual) throws Exception {
        try (InputStream in = getClass().getResourceAsStream("/health-payloads.expected.json");
             Scanner scanner = new Scanner(in, "UTF-8")) {
            Object expected = new JSONObject(scanner.useDelimiter("\\A").next()).get(key);
            assertEquals(canonical(expected), canonical(actual));
        }
    }

    private static String canonical(Object value) throws Exception {
        if (value instanceof JSONObject) {
            JSONObject o = (JSONObject) value;
            Map<String, String> sorted = new java.util.TreeMap<>();
            for (java.util.Iterator<?> it = o.keys(); it.hasNext(); ) {
                String k = (String) it.next();
                sorted.put(k, canonical(o.get(k)));
            }
            return sorted.toString();
        }
        if (value instanceof JSONArray) {
            JSONArray a = (JSONArray) value;
            StringBuilder out = new StringBuilder("[");
            for (int i = 0; i < a.length(); i++) out.append(canonical(a.get(i))).append(',');
            return out.append(']').toString();
        }
        if (value instanceof Number) {
            // 82 and 82.0 are the same JSON number
            return new java.math.BigDecimal(value.toString()).stripTrailingZeros().toPlainString();
        }
        return String.valueOf(value);
    }

    @Test
    public void stageTypesMapToTheFourStoredStages() {
        Map<Integer, String> expected = new HashMap<>();
        expected.put(DEEP, "Deep");
        expected.put(REM, "REM");
        expected.put(LIGHT, "Core");
        expected.put(SLEEPING, "Core");
        expected.put(UNKNOWN, "Core");
        expected.put(AWAKE, "Awake");
        expected.put(AWAKE_IN_BED, "Awake");
        expected.put(OUT_OF_BED, "Awake");
        expected.forEach((type, name) -> assertEquals(name, HealthMappers.INSTANCE.stageName(type)));
    }

    @Test
    public void sleepPayloadMatchesTheContract() throws Exception {
        assertMatchesFixture("sleep", HealthMappers.INSTANCE.sleepPayload(USER, exampleSegments()));
    }

    @Test
    public void sessionWithoutStagesIsOneCoreSegment() throws Exception {
        List<JSONObject> segments = HealthMappers.INSTANCE.sleepSegments(
                Collections.singletonList(sleep("2026-11-27T22:00:00Z", "2026-11-28T05:00:00Z")));
        assertEquals(1, segments.size());
        assertEquals("Core", segments.get(0).getString("Name"));
        assertEquals(420, segments.get(0).getLong("Duration"));
    }

    @Test
    public void overlappingSessionsKeepTheMostDetailedOne() {
        HealthMappers.Sleep phone = sleep("2026-11-27T21:00:00Z", "2026-11-28T06:00:00Z");
        HealthMappers.Sleep watch = sleep("2026-11-27T21:10:00Z", "2026-11-28T05:50:00Z",
                stage("2026-11-27T21:10:00Z", "2026-11-28T05:50:00Z", DEEP));
        HealthMappers.Sleep nap = sleep("2026-11-28T12:00:00Z", "2026-11-28T12:30:00Z");
        assertEquals(Arrays.asList(watch, nap),
                HealthMappers.INSTANCE.withoutOverlaps(Arrays.asList(nap, phone, watch)));
    }

    @Test
    public void segmentsUnderAMinuteAreDroppedAndStartsAreUnique() {
        List<JSONObject> segments = HealthMappers.INSTANCE.sleepSegments(Collections.singletonList(sleep(
                "2026-11-27T21:00:00Z", "2026-11-27T22:00:00Z",
                stage("2026-11-27T21:00:00Z", "2026-11-27T21:00:20Z", AWAKE),
                stage("2026-11-27T21:10:00Z", "2026-11-27T21:20:00Z", LIGHT),
                stage("2026-11-27T21:10:00.900Z", "2026-11-27T21:30:00Z", DEEP))));
        assertEquals(1, segments.size());
    }

    @Test
    public void aSegmentIsNeverLongEnoughToBeReadAsSeconds() throws Exception {
        List<JSONObject> segments = HealthMappers.INSTANCE.sleepSegments(
                Collections.singletonList(sleep("2026-11-26T00:00:00Z", "2026-11-27T00:00:00Z")));
        assertEquals(1000, segments.get(0).getLong("Duration"));
    }

    @Test
    public void daysUseLocalDatesAndTheLastWeightOfTheDay() throws Exception {
        LocalDate d27 = LocalDate.parse("2026-11-27");
        LocalDate d28 = LocalDate.parse("2026-11-28");
        Map<LocalDate, Long> steps = new HashMap<>();
        steps.put(d27, 8421L);
        List<HealthMappers.Day> days = HealthMappers.INSTANCE.days(
                Arrays.asList(d28, d27, LocalDate.parse("2026-11-26")), steps,
                Arrays.asList(
                        // 23:30 UTC on the 27th is already the 28th in Cairo
                        new HealthMappers.Weight(at("2026-11-27T23:30:00Z"), 81.2345),
                        new HealthMappers.Weight(at("2026-11-27T06:00:00Z"), 82.0),
                        new HealthMappers.Weight(at("2026-11-27T05:00:00Z"), 83.0)),
                CAIRO);
        assertEquals(Arrays.asList(
                new HealthMappers.Day(d27, 8421L, 82.0),
                new HealthMappers.Day(d28, null, 81.23)), days);
        assertMatchesFixture("days", HealthMappers.INSTANCE.dayRows(USER, days));
    }

    @Test
    public void unchangedDaysAreNotUploadedAgain() throws Exception {
        HealthMappers.Day same = new HealthMappers.Day(LocalDate.parse("2026-11-27"), 100L, null);
        HealthMappers.Day grew = new HealthMappers.Day(LocalDate.parse("2026-11-28"), 200L, null);
        JSONObject uploaded = new JSONObject()
                .put("2026-11-27", HealthMappers.INSTANCE.signature(same))
                .put("2026-11-28", "150|");
        assertEquals(Collections.singletonList(grew),
                HealthMappers.INSTANCE.changedDays(Arrays.asList(same, grew), uploaded));
    }

    @Test
    public void workoutRowsMatchTheContractAndKeepOneRowPerRecord() throws Exception {
        HealthMappers.Workout run = new HealthMappers.Workout("hc-1",
                at("2026-11-27T16:00:00Z"), at("2026-11-27T16:42:10Z"), "running", " Evening run ");
        JSONArray rows = HealthMappers.INSTANCE.workoutRows(USER, Arrays.asList(run, run));
        assertEquals(1, rows.length());
        assertMatchesFixture("workouts", rows);
        assertTrue(HealthMappers.INSTANCE.workoutRows(USER, Collections.singletonList(
                new HealthMappers.Workout("hc-2", run.getStart(), run.getEnd(), "yoga", " ")))
                .getJSONObject(0).isNull("title"));
    }
}
