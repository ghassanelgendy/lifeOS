package com.ghassanelgendy.lifeos;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.junit.Test;

public class SessionTokensTest {
    private static JSONObject session(long expiresAt) throws Exception {
        return new JSONObject()
                .put("access_token", "old-access")
                .put("refresh_token", "old-refresh")
                .put("expires_at", expiresAt)
                .put("token_type", "bearer")
                .put("user", new JSONObject().put("id", "user-1").put("email", "a@b.c"));
    }

    @Test
    public void refreshesOnlyNearExpiry() throws Exception {
        assertFalse(SessionTokens.needsRefresh(session(10_000), 10_000 - 3600));
        assertTrue(SessionTokens.needsRefresh(session(10_000), 10_000 - 60));
        assertTrue(SessionTokens.needsRefresh(new JSONObject().put("refresh_token", "r"), 0));
    }

    @Test
    public void mergeKeepsUserAndComputesExpiresAt() throws Exception {
        JSONObject resp = new JSONObject()
                .put("access_token", "new-access").put("refresh_token", "new-refresh").put("expires_in", 3600);
        JSONObject merged = SessionTokens.mergeRefreshed(session(1), resp, 5000);
        assertEquals("new-access", merged.getString("access_token"));
        assertEquals("new-refresh", merged.getString("refresh_token"));
        assertEquals(8600, merged.getLong("expires_at"));
        assertEquals("user-1", SessionTokens.userId(merged));

        JSONObject withExpiry = SessionTokens.mergeRefreshed(session(1), resp.put("expires_at", 42), 5000);
        assertEquals(42, withExpiry.getLong("expires_at"));
    }

    @Test
    public void userIdMissing() throws Exception {
        assertNull(SessionTokens.userId(new JSONObject()));
    }
}
