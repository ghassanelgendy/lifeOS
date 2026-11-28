package com.ghassanelgendy.lifeos;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Iterator;

/** Pure helpers for the supabase-js session JSON (unit-tested in SessionTokensTest). */
public final class SessionTokens {
    /** Refresh this long before expiry, so a request never leaves with a token about to die. */
    public static final long REFRESH_MARGIN_SECONDS = 120;

    private SessionTokens() {}

    public static boolean needsRefresh(JSONObject session, long nowSeconds) {
        String access = session.optString("access_token", "");
        if (access.isEmpty()) return true;
        long expiresAt = session.optLong("expires_at", 0);
        return expiresAt <= 0 || expiresAt - nowSeconds < REFRESH_MARGIN_SECONDS;
    }

    /**
     * Merges a GoTrue `/token?grant_type=refresh_token` response into the stored session, keeping
     * the shape supabase-js writes (access_token, refresh_token, expires_in, expires_at, user, …).
     */
    public static JSONObject mergeRefreshed(JSONObject stored, JSONObject response, long nowSeconds) throws JSONException {
        JSONObject merged = new JSONObject(stored.toString());
        Iterator<String> keys = response.keys();
        while (keys.hasNext()) {
            String k = keys.next();
            merged.put(k, response.get(k));
        }
        if (!response.has("expires_at")) {
            merged.put("expires_at", nowSeconds + response.optLong("expires_in", 3600));
        }
        return merged;
    }

    public static String userId(JSONObject session) {
        JSONObject user = session.optJSONObject("user");
        String id = user != null ? user.optString("id", "") : "";
        return id.isEmpty() ? null : id;
    }
}
