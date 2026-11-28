package com.ghassanelgendy.lifeos;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.provider.Settings;
import android.util.Log;

import androidx.core.content.ContextCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

import org.json.JSONObject;

import java.lang.ref.WeakReference;
import java.util.HashSet;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * JS ↔ native bridge for background automation (src/lib/androidNativeSession.ts).
 *
 * - storageGetItem / storageSetItem / storageRemoveItem: supabase-js auth storage on Android, backed
 *   by {@link SecureStore} (Android Keystore), so native workers share and refresh the same session.
 * - configure: backend URL + anon key + auth storage key after sign-in; schedules the 4h worker.
 * - clearSession: sign-out; wipes the session and config and cancels background work.
 */
@CapacitorPlugin(
    name = "LifeOSAndroidBridge",
    permissions = {
        @Permission(
            alias = "sms",
            strings = { Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS }
        )
    }
)
public class LifeOSAndroidBridgePlugin extends Plugin {
    private static final String TAG = "LifeOSAndroidBridge";
    private static final String UNIQUE_WORK_NAME = "LifeOSDailyScreenTimeWork";

    // Network work off the shared plugin thread, so auth storage calls never wait on an upload.
    private final ExecutorService syncExecutor = Executors.newSingleThreadExecutor();

    private static volatile WeakReference<LifeOSAndroidBridgePlugin> active = new WeakReference<>(null);

    @PluginMethod
    public void configure(PluginCall call) {
        String userId = trim(call.getString("userId"));
        String supabaseUrl = trim(call.getString("supabaseUrl"));
        String anonKey = trim(call.getString("supabaseAnonKey"));
        String storageKey = trim(call.getString("storageKey"));
        if (userId.isEmpty() || supabaseUrl.isEmpty() || anonKey.isEmpty() || storageKey.isEmpty()) {
            call.reject("userId, supabaseUrl, supabaseAnonKey and storageKey are required");
            return;
        }
        if (!supabaseUrl.startsWith("https://")) {
            call.reject("supabaseUrl must be https");
            return;
        }

        Context context = getContext();
        NativeConfig.save(context, userId, supabaseUrl, anonKey, storageKey);
        schedulePeriodicScreenTimeSync(context);

        JSObject ret = new JSObject();
        ret.put("configured", true);
        ret.put("userId", userId);
        call.resolve(ret);
    }

    /** Pre-T-011 name, kept so an older web bundle talking to this APK still works. */
    @PluginMethod
    public void configureUser(PluginCall call) {
        configure(call);
    }

    @PluginMethod
    public void clearSession(PluginCall call) {
        Context context = getContext();
        WorkManager.getInstance(context).cancelUniqueWork(UNIQUE_WORK_NAME);
        SmsHandoffWorker.cancel(context);
        SecureStore.clear(context); // session and queued SMS
        NativeConfig.clearUser(context);
        ScreenTimeSync.clear(context);
        Log.i(TAG, "Cleared native session");
        call.resolve();
    }

    @PluginMethod
    public void storageGetItem(PluginCall call) {
        String key = call.getString("key");
        if (key == null) { call.reject("key is required"); return; }
        JSObject ret = new JSObject();
        String value = SecureStore.get(getContext(), key);
        ret.put("value", value == null ? JSObject.NULL : value);
        call.resolve(ret);
    }

    @PluginMethod
    public void storageSetItem(PluginCall call) {
        String key = call.getString("key");
        String value = call.getString("value");
        if (key == null || value == null) { call.reject("key and value are required"); return; }
        if (SecureStore.put(getContext(), key, value)) call.resolve();
        else call.reject("secure store write failed");
    }

    @PluginMethod
    public void storageRemoveItem(PluginCall call) {
        String key = call.getString("key");
        if (key == null) { call.reject("key is required"); return; }
        SecureStore.remove(getContext(), key);
        call.resolve();
    }

    @PluginMethod
    public void getPendingSms(PluginCall call) {
        int limit = call.getInt("limit", 100);
        try {
            JSObject ret = new JSObject();
            ret.put("messages", SmsStore.pending(getContext(), limit));
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not read the SMS queue");
        }
    }

    @PluginMethod
    public void ackSms(PluginCall call) {
        JSArray ids = call.getArray("ids");
        if (ids == null) { call.reject("ids is required"); return; }
        try {
            if (SmsStore.remove(getContext(), new HashSet<>(ids.<String>toList()))) call.resolve();
            else call.reject("SMS queue write failed");
        } catch (Exception e) {
            call.reject("Could not update the SMS queue");
        }
    }

    /** One-off, user-initiated import of the last N days of the inbox into the on-device queue. */
    @PluginMethod
    public void backfillSms(PluginCall call) {
        final Context context = getContext().getApplicationContext();
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_SMS)
                != PackageManager.PERMISSION_GRANTED) {
            call.reject("SMS permission is not granted");
            return;
        }
        final NativeConfig config = NativeConfig.load(context);
        if (!config.isComplete()) { call.reject("Not signed in"); return; }
        final int days = Math.max(1, Math.min(60, call.getInt("days", 60)));
        syncExecutor.execute(() -> {
            try {
                List<SmsStore.Message> inbox =
                        SmsInbox.since(context, System.currentTimeMillis() - TimeUnit.DAYS.toMillis(days));
                JSObject ret = new JSObject();
                ret.put("scanned", inbox.size());
                ret.put("queued", SmsStore.add(context, config.userId, inbox));
                call.resolve(ret);
            } catch (Exception e) {
                Log.e(TAG, "SMS backfill failed", e);
                call.reject("Could not read the SMS inbox");
            }
        });
    }

    /** From {@link SmsHandoffWorker}: tell a running WebView there is something to parse. */
    static void notifySmsPending() {
        LifeOSAndroidBridgePlugin plugin = active.get();
        if (plugin != null) plugin.notifyListeners("smsPending", new JSObject());
    }

    @Override
    public void load() {
        active = new WeakReference<>(this);
    }

    @PluginMethod
    public void getAutomationStatus(PluginCall call) {
        Context context = getContext();
        NativeConfig config = NativeConfig.load(context);

        JSObject ret = new JSObject();
        ret.put("isAndroid", true);
        ret.put("hasSmsPermission",
                ContextCompat.checkSelfPermission(context, Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED);
        ret.put("hasUsageStatsPermission", ScreenTimeWorker.hasUsageStatsPermission(context));
        ret.put("isConfigured", config.isComplete());
        ret.put("configuredUserId", config.userId);
        ret.put("lastScreenTimeSync", toJs(ScreenTimeSync.lastStatus(context)));
        call.resolve(ret);
    }

    @PluginMethod
    public void requestUsageStatsPermission(PluginCall call) {
        Context context = getContext();
        if (ScreenTimeWorker.hasUsageStatsPermission(context)) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }

        try {
            Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);

            JSObject ret = new JSObject();
            ret.put("openedSettings", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not open Usage Access Settings: " + e.getMessage());
        }
    }

    /** "Sync now": runs one sync and resolves with its outcome (same shape as lastScreenTimeSync). */
    @PluginMethod
    public void triggerScreenTimeSyncNow(PluginCall call) {
        final Context context = getContext().getApplicationContext();
        syncExecutor.execute(() -> {
            JSObject ret = toJs(ScreenTimeSync.run(context));
            ret.put("triggered", true);
            call.resolve(ret);
        });
    }

    private static JSObject toJs(JSONObject o) {
        if (o == null) return null;
        try {
            return new JSObject(o.toString());
        } catch (Exception e) {
            return null;
        }
    }

    private static String trim(String s) {
        return s == null ? "" : s.trim();
    }

    private void schedulePeriodicScreenTimeSync(Context context) {
        Constraints constraints = new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build();

        PeriodicWorkRequest workRequest =
                new PeriodicWorkRequest.Builder(ScreenTimeWorker.class, 4, TimeUnit.HOURS)
                        .setConstraints(constraints)
                        .build();

        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                UNIQUE_WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                workRequest
        );
    }
}
