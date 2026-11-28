package com.ghassanelgendy.lifeos;

import android.content.Context;
import android.util.Log;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.Map;

/**
 * The user's Supabase session as seen by native code.
 *
 * supabase-js in the WebView uses the plugin's storage methods as its auth storage, so the session
 * JSON it writes (and rotates) lands in {@link SecureStore} under the configured storage key. Native
 * workers read the same entry; when the access token is (nearly) expired they refresh it against
 * GoTrue and write the rotated session back, so the WebView picks it up on its next storage read
 * instead of reusing a spent refresh token.
 */
public final class NativeSession {
    private static final String TAG = "LifeOSNativeSession";

    public static final class Auth {
        public final NativeConfig config;
        public final String accessToken;
        public final String userId;
        Auth(NativeConfig config, String accessToken, String userId) {
            this.config = config;
            this.accessToken = accessToken;
            this.userId = userId;
        }
        public Map<String, String> headers() {
            Map<String, String> h = new HashMap<>();
            h.put("apikey", config.anonKey);
            h.put("Authorization", "Bearer " + accessToken);
            return h;
        }
    }

    private NativeSession() {}

    /** Returns a usable user access token, refreshing it if needed, or null if signed out. Blocking. */
    public static synchronized Auth get(Context context) {
        NativeConfig config = NativeConfig.load(context);
        if (!config.isComplete()) return null;
        try {
            String raw = SecureStore.get(context, config.storageKey);
            if (raw == null) return null;
            JSONObject session = new JSONObject(raw);
            long now = System.currentTimeMillis() / 1000;
            String userId = SessionTokens.userId(session);
            if (userId == null) userId = config.userId;
            if (!SessionTokens.needsRefresh(session, now)) {
                return new Auth(config, session.getString("access_token"), userId);
            }

            String refreshToken = session.optString("refresh_token", "");
            if (refreshToken.isEmpty()) return null;
            JSONObject body = new JSONObject().put("refresh_token", refreshToken);
            Map<String, String> headers = new HashMap<>();
            headers.put("apikey", config.anonKey);
            Http.Response res = Http.postJson(
                    config.supabaseUrl + "/auth/v1/token?grant_type=refresh_token", headers, body.toString());
            if (!res.ok()) {
                // 400 = refresh token revoked/used: the WebView will sign the user out on next open.
                Log.w(TAG, "Token refresh failed: HTTP " + res.code);
                return null;
            }

            // Commit guard (mirrors supabase-js): if the WebView rotated or removed the session while
            // we were refreshing, its write wins.
            String after = SecureStore.get(context, config.storageKey);
            if (after == null) return null;
            JSONObject current = new JSONObject(after);
            if (!refreshToken.equals(current.optString("refresh_token", ""))) {
                return SessionTokens.needsRefresh(current, now)
                        ? null
                        : new Auth(config, current.getString("access_token"), userId);
            }

            JSONObject merged = SessionTokens.mergeRefreshed(session, new JSONObject(res.body), now);
            SecureStore.put(context, config.storageKey, merged.toString());
            Log.i(TAG, "Refreshed access token natively");
            return new Auth(config, merged.getString("access_token"), userId);
        } catch (Exception e) {
            Log.e(TAG, "Could not load session", e);
            return null;
        }
    }
}
