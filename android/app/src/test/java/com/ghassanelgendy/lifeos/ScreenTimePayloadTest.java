package com.ghassanelgendy.lifeos;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.junit.Test;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Scanner;

public class ScreenTimePayloadTest {
    private static final List<ScreenTimePayload.App> APPS = Arrays.asList(
            new ScreenTimePayload.App("Instagram", "com.instagram.android", 2520, 4, 1795854600000L, 1795857120000L),
            new ScreenTimePayload.App("YouTube", "com.google.android.youtube", 600, 1, 1795860000000L, 1795860600000L));

    private static String fixture() {
        InputStream in = ScreenTimePayloadTest.class.getResourceAsStream("/screentime-payload.expected.json");
        try (Scanner s = new Scanner(in, StandardCharsets.UTF_8.name()).useDelimiter("\\A")) {
            return s.next();
        }
    }

    @Test
    public void buildMatchesSharedFixture() throws Exception {
        JSONObject built = ScreenTimePayload.build(
                "8f4c2a1e-3b5d-4c7e-9a1f-2d3e4f5a6b7c", "Google Pixel 8", "2026-11-28", "14:05", 3, APPS);
        JSONObject expected = new JSONObject(fixture());
        assertTrue("payload drifted from screentime-payload.expected.json:\n" + built.toString(2),
                same(expected, built));
    }

    /** Order-insensitive deep equality for org.json values (android.jar's org.json lacks similar()). */
    private static boolean same(Object a, Object b) throws Exception {
        if (a instanceof JSONObject && b instanceof JSONObject) {
            JSONObject x = (JSONObject) a, y = (JSONObject) b;
            if (x.length() != y.length()) return false;
            java.util.Iterator<String> keys = x.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                if (!y.has(k) || !same(x.get(k), y.get(k))) return false;
            }
            return true;
        }
        if (a instanceof org.json.JSONArray && b instanceof org.json.JSONArray) {
            org.json.JSONArray x = (org.json.JSONArray) a, y = (org.json.JSONArray) b;
            if (x.length() != y.length()) return false;
            for (int i = 0; i < x.length(); i++) if (!same(x.get(i), y.get(i))) return false;
            return true;
        }
        if (a instanceof Number && b instanceof Number) {
            return ((Number) a).doubleValue() == ((Number) b).doubleValue();
        }
        return a.equals(b);
    }

    @Test
    public void changedSinceSendsOnlyNewOrGrownApps() throws Exception {
        JSONObject uploaded = new JSONObject()
                .put("com.instagram.android", 2500)       // grew 20s  → below threshold, skipped
                .put("com.google.android.youtube", 500); // grew 100s → sent
        List<ScreenTimePayload.App> changed = ScreenTimePayload.changedSince(APPS, uploaded);
        assertEquals(1, changed.size());
        assertEquals("com.google.android.youtube", changed.get(0).packageName);

        assertEquals(2, ScreenTimePayload.changedSince(APPS, new JSONObject()).size());
        assertEquals(2, ScreenTimePayload.changedSince(APPS, null).size());
    }

    @Test
    public void isoUtcIsUtc() {
        assertEquals("2026-11-28T08:30:00Z", ScreenTimePayload.isoUtc(1795854600000L));
    }

    @Test
    public void osCategoryNameMapsKnownCategories() {
        assertEquals("game", ScreenTimePayload.osCategoryName(0));
        assertEquals("social", ScreenTimePayload.osCategoryName(4));
        assertEquals("accessibility", ScreenTimePayload.osCategoryName(8));
        assertNull(ScreenTimePayload.osCategoryName(-1));
        assertNull(ScreenTimePayload.osCategoryName(99));
    }
}
