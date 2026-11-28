package com.ghassanelgendy.lifeos;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * Backend config handed over by the WebView after sign-in (see src/lib/androidNativeSession.ts).
 * Nothing here is secret: the URL and anon key ship in the web bundle anyway. The session itself
 * lives in {@link SecureStore} under {@link #storageKey}. There are deliberately no defaults:
 * an unconfigured install uploads nothing.
 */
public final class NativeConfig {
    static final String PREFS_NAME = "LifeOSNativePrefs";
    private static final String KEY_USER_ID = "lifeos_user_id";
    private static final String KEY_SUPABASE_URL = "lifeos_supabase_url";
    private static final String KEY_SUPABASE_ANON = "lifeos_supabase_anon";
    private static final String KEY_STORAGE_KEY = "lifeos_auth_storage_key";

    public final String userId;
    public final String supabaseUrl;
    public final String anonKey;
    public final String storageKey;

    private NativeConfig(String userId, String supabaseUrl, String anonKey, String storageKey) {
        this.userId = userId;
        this.supabaseUrl = supabaseUrl;
        this.anonKey = anonKey;
        this.storageKey = storageKey;
    }

    static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static NativeConfig load(Context context) {
        SharedPreferences p = prefs(context);
        return new NativeConfig(
                p.getString(KEY_USER_ID, null),
                p.getString(KEY_SUPABASE_URL, null),
                p.getString(KEY_SUPABASE_ANON, null),
                p.getString(KEY_STORAGE_KEY, null));
    }

    public static void save(Context context, String userId, String supabaseUrl, String anonKey, String storageKey) {
        prefs(context).edit()
                .putString(KEY_USER_ID, userId)
                .putString(KEY_SUPABASE_URL, supabaseUrl.replaceAll("/+$", ""))
                .putString(KEY_SUPABASE_ANON, anonKey)
                .putString(KEY_STORAGE_KEY, storageKey)
                .commit();
    }

    /** Sign-out: forget the user (keeps nothing that could upload on their behalf). */
    public static void clearUser(Context context) {
        prefs(context).edit().remove(KEY_USER_ID).commit();
    }

    public boolean isComplete() {
        return notEmpty(userId) && notEmpty(supabaseUrl) && notEmpty(anonKey) && notEmpty(storageKey);
    }

    private static boolean notEmpty(String s) {
        return s != null && !s.trim().isEmpty();
    }
}
