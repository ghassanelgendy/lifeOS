package com.ghassanelgendy.lifeos;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Settings;
import android.webkit.WebSettings;
import android.util.Log;

import androidx.activity.result.ActivityResult;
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
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONException;
import org.json.JSONObject;

import java.lang.ref.WeakReference;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * JS ↔ native bridge for background automation (src/lib/androidNativeSession.ts).
 *
 * - storageGetItem / storageSetItem / storageRemoveItem: supabase-js auth storage on Android, backed
 *   by {@link SecureStore} (Android Keystore), so native workers share and refresh the same session.
 * - configure: backend URL + anon key + auth storage key after sign-in; schedules the screen time
 *   (4h) and Health Connect (3h) workers.
 * - clearSession: sign-out; wipes the session and config and cancels background work.
 */
@CapacitorPlugin(
    name = "LifeOSAndroidBridge",
    permissions = {
        @Permission(
            alias = "sms",
            strings = { Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS }
        ),
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        ),
        @Permission(
            alias = "health",
            strings = {
                "android.permission.health.READ_STEPS",
                "android.permission.health.READ_SLEEP",
                "android.permission.health.READ_WEIGHT",
                "android.permission.health.READ_EXERCISE",
                "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND"
            }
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
        HealthSyncWorker.schedule(context);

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
        FinanceNotifications.cancelSmsWaiting(context);
        LockscreenReminderScheduler.cancelAll(context);
        HealthSyncWorker.cancel(context);
        SecureStore.clear(context); // session and queued SMS
        NativeConfig.clearUser(context);
        ScreenTimeSync.clear(context);
        HealthSync.clear(context);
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
    public void syncLockscreenReminders(PluginCall call) {
        JSArray reminders = call.getArray("reminders");
        JSObject labels = call.getObject("labels");
        boolean privacyPrivate = Boolean.TRUE.equals(call.getBoolean("privacyPrivate", false));
        LockscreenReminderScheduler.sync(getContext(), reminders, labels, privacyPrivate);
        JSObject ret = new JSObject();
        ret.put("scheduled", reminders != null ? reminders.length() : 0);
        call.resolve(ret);
    }

    @PluginMethod
    public void clearLockscreenReminders(PluginCall call) {
        LockscreenReminderScheduler.cancelAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void drainCompletedLockscreenActions(PluginCall call) {
        org.json.JSONArray actions = LockscreenReminderStore.drainCompleted(getContext());
        JSObject ret = new JSObject();
        ret.put("actions", actions);
        call.resolve(ret);
    }

    /** Whether system touch feedback is on; the haptics plugin doesn't check it itself. */
    @PluginMethod
    @SuppressWarnings("deprecation") // still the readable switch for apps; intensity keys are hidden
    public void getHapticSettings(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("enabled", Settings.System.getInt(
                getContext().getContentResolver(), Settings.System.HAPTIC_FEEDBACK_ENABLED, 1) != 0);
        call.resolve(ret);
    }

    /** Text size from Settings, relative to the zoom the WebView started with (system font size). */
    @PluginMethod
    public void setTextZoom(PluginCall call) {
        int percent = Math.max(80, Math.min(150, call.getInt("percent", 100)));
        getActivity().runOnUiThread(() -> {
            WebSettings settings = getBridge().getWebView().getSettings();
            if (baseTextZoom == 0) baseTextZoom = settings.getTextZoom();
            settings.setTextZoom(Math.round(baseTextZoom * percent / 100f));
            call.resolve();
        });
    }

    /** Lock screen / notification controls for audio the WebView is playing. */
    @PluginMethod
    public void updateMediaPlayback(PluginCall call) {
        try {
            MediaPlaybackService.show(
                    getContext(),
                    call.getString("title", ""),
                    call.getString("artist", ""),
                    Boolean.TRUE.equals(call.getBoolean("playing", false)),
                    call.getString("artworkBase64"));
            call.resolve();
        } catch (Exception e) {
            // Android refuses to start the service if the app is already in the background.
            call.reject("Media controls unavailable", e);
        }
    }

    @PluginMethod
    public void stopMediaPlayback(PluginCall call) {
        MediaPlaybackService.stop(getContext());
        call.resolve();
    }

    /** From {@link MediaPlaybackService}: a playback button was pressed outside the app. */
    static void notifyMediaAction(String action) {
        LifeOSAndroidBridgePlugin plugin = active.get();
        if (plugin != null) plugin.notifyListeners("mediaAction", new JSObject().put("action", action));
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
            if (SmsStore.remove(getContext(), new HashSet<>(ids.<String>toList()))) {
                if (SmsStore.isEmpty(getContext())) FinanceNotifications.cancelSmsWaiting(getContext());
                call.resolve();
            } else {
                call.reject("SMS queue write failed");
            }
        } catch (Exception e) {
            call.reject("Could not update the SMS queue");
        }
    }

    /** User-initiated import of the last N days (or 0 = All time) of the inbox into the on-device queue. */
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
        final int requestedDays = call.getInt("days", 60);
        final long sinceMillis = requestedDays <= 0
                ? 0L
                : System.currentTimeMillis() - TimeUnit.DAYS.toMillis(Math.min(36500, requestedDays));
        syncExecutor.execute(() -> {
            try {
                List<SmsStore.Message> inbox = SmsInbox.since(context, sinceMillis);
                JSObject ret = new JSObject();
                ret.put("scanned", inbox.size());
                ret.put("queued", SmsStore.add(context, config.userId, inbox, "android_backfill"));
                call.resolve(ret);
            } catch (Exception e) {
                Log.e(TAG, "SMS backfill failed", e);
                call.reject("Could not read the SMS inbox");
            }
        });
    }

    /** Chunked, cursor-paginated inbox import for full historical sync with progress updates. */
    @PluginMethod
    public void backfillSmsChunk(PluginCall call) {
        final Context context = getContext().getApplicationContext();
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_SMS)
                != PackageManager.PERMISSION_GRANTED) {
            call.reject("SMS permission is not granted");
            return;
        }
        final NativeConfig config = NativeConfig.load(context);
        if (!config.isComplete()) { call.reject("Not signed in"); return; }
        final JSObject data = call.getData();
        final long sinceMillis = Math.max(0L, data != null ? data.optLong("sinceMillis", 0L) : 0L);
        final long cursorDate = Math.max(0L, data != null ? data.optLong("cursorDate", 0L) : 0L);
        final long cursorId = Math.max(0L, data != null ? data.optLong("cursorId", 0L) : 0L);
        final int maxScan = Math.max(50, Math.min(1000, call.getInt("maxScan", 500)));
        final int maxCandidates = Math.max(50, Math.min(500, call.getInt("maxCandidates", 200)));
        final boolean includeTotal = Boolean.TRUE.equals(call.getBoolean("includeTotal", false));

        syncExecutor.execute(() -> {
            try {
                int totalInRange = includeTotal ? SmsInbox.countSince(context, sinceMillis) : -1;
                SmsInbox.Page page = SmsInbox.page(
                        context, sinceMillis, cursorDate, cursorId, maxScan, maxCandidates);
                int queued = SmsStore.add(context, config.userId, page.messages, "android_backfill");
                JSObject ret = new JSObject();
                ret.put("scanned", page.scanned);
                ret.put("candidates", page.messages.size());
                ret.put("queued", queued);
                ret.put("nextCursorDate", page.nextCursorDate);
                ret.put("nextCursorId", page.nextCursorId);
                ret.put("hasMore", page.hasMore);
                if (includeTotal) ret.put("totalInRange", totalInRange);
                call.resolve(ret);
            } catch (Exception e) {
                Log.e(TAG, "Chunked SMS backfill failed", e);
                call.reject("Could not read the SMS inbox");
            }
        });
    }

    /** From {@link SmsHandoffWorker}: tell a running WebView there is something to parse. */
    static void notifySmsPending() {
        LifeOSAndroidBridgePlugin plugin = active.get();
        if (plugin != null) plugin.notifyListeners("smsPending", new JSObject());
    }

    /** WebView text zoom before the app's own setting; read once, on the UI thread. */
    private int baseTextZoom;

    @Override
    public void load() {
        active = new WeakReference<>(this);
    }

    /** Between the activity's start and stop. False in a process started only for background work. */
    private static volatile boolean appVisible;

    static boolean isAppVisible() {
        return appVisible;
    }

    @Override
    protected void handleOnStart() {
        super.handleOnStart();
        appVisible = true;
        // The app imports the queued SMS now.
        FinanceNotifications.cancelSmsWaiting(getContext());
    }

    @Override
    protected void handleOnStop() {
        super.handleOnStop();
        appVisible = false;
    }

    /** {palettes} from {@link SystemPalettes}, or {palettes: null} below Android 12. */
    @PluginMethod
    public void getSystemPalettes(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("palettes", Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                ? SystemPalettes.read(getContext())
                : JSObject.NULL);
        call.resolve(ret);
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

    /** Live state of every capability on the permissions screen. */
    @PluginMethod
    public void getPermissionSnapshot(PluginCall call) {
        Context context = getContext();
        JSObject capabilities = new JSObject();
        capabilities.put("notifications", Capabilities.notifications(context));
        capabilities.put("sms", Capabilities.sms(context));
        capabilities.put("usageAccess", Capabilities.usageAccess(context));
        capabilities.put("healthConnect", Capabilities.healthConnect(context));
        capabilities.put("battery", Capabilities.battery(context));

        JSObject ret = new JSObject();
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        ret.put("installedFromStore", Capabilities.installedFromStore(context));
        ret.put("capabilities", capabilities);
        ret.put("healthProvider", HealthConnect.availability(context));
        call.resolve(ret);
    }

    /**
     * The single "Allow" tap. Runtime permissions resolve after the system dialog with
     * {granted, canAskAgain}; settings screens resolve at once with {openedSettings} and the web
     * side re-reads the snapshot on resume.
     */
    @PluginMethod
    public void requestCapability(PluginCall call) {
        Context context = getContext();
        String capability = call.getString("capability", "");
        switch (capability) {
            case "notifications":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                        && !Capabilities.has(context, Manifest.permission.POST_NOTIFICATIONS)) {
                    requestPermissionForAlias("notifications", call, "capabilityPermissionCallback");
                } else if (Capabilities.GRANTED.equals(Capabilities.notifications(context))) {
                    resolveGranted(call, true, true);
                } else {
                    resolveOpened(call, Capabilities.openNotificationSettings(context));
                }
                break;
            case "sms":
                requestPermissionForAlias("sms", call, "capabilityPermissionCallback");
                break;
            case "healthConnect":
                requestHealthAccess(call);
                break;
            case "usageAccess":
                resolveOpened(call, Capabilities.openUsageAccessSettings(context));
                break;
            case "battery":
                resolveOpened(call, Capabilities.openBatterySettings(context));
                break;
            default:
                call.reject("Unknown capability");
        }
    }

    private void requestHealthAccess(PluginCall call) {
        Context context = getContext();
        String availability = HealthConnect.availability(context);
        if (HealthConnect.UNSUPPORTED.equals(availability)) {
            call.reject("Health Connect needs Android 9 or newer");
        } else if (HealthConnect.NEEDS_INSTALL.equals(availability)) {
            resolveOpened(call, HealthConnect.openStore(context));
        } else if (Build.VERSION.SDK_INT >= Capabilities.HEALTH_MIN_SDK) {
            requestPermissionForAlias("health", call, "capabilityPermissionCallback");
        } else {
            try {
                startActivityForResult(call, HealthConnect.permissionRequestIntent(context), "healthPermissionResult");
            } catch (Exception e) {
                call.reject("Could not open Health Connect");
            }
        }
    }

    /** Android 9-13: back from the Health Connect app's permission screen. */
    @ActivityCallback
    private void healthPermissionResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        // The app stops showing its dialog after repeated denials, so point at its settings.
        resolveGranted(call, Capabilities.GRANTED.equals(Capabilities.healthConnect(getContext())), false);
    }

    @PluginMethod
    public void openHealthConnectStore(PluginCall call) {
        if (HealthConnect.openStore(getContext())) call.resolve();
        else call.reject("Could not open the Play Store");
    }

    /** Availability, access and the last sync, for the Health Connect card. */
    @PluginMethod
    public void getHealthStatus(PluginCall call) {
        Context context = getContext();
        Set<String> granted = HealthConnect.grantedPermissions(context);
        JSObject ret = new JSObject();
        ret.put("availability", HealthConnect.availability(context));
        ret.put("permission", HealthConnect.permissionState(granted));
        ret.put("backgroundAllowed", granted.contains(HealthConnect.BACKGROUND));
        ret.put("backgroundSupported", HealthConnect.backgroundSupported(context));
        ret.put("lastSync", toJs(HealthSync.lastStatus(context)));
        call.resolve(ret);
    }

    /** "Sync now": runs one Health Connect sync and resolves with its outcome (as lastSync). */
    @PluginMethod
    public void triggerHealthSyncNow(PluginCall call) {
        final Context context = getContext().getApplicationContext();
        syncExecutor.execute(() -> call.resolve(toJs(HealthSync.run(context))));
    }

    @PermissionCallback
    private void capabilityPermissionCallback(PluginCall call) {
        Context context = getContext();
        String capability = call.getString("capability", "");
        String state;
        String permission;
        switch (capability) {
            case "notifications":
                state = Capabilities.notifications(context);
                permission = Manifest.permission.POST_NOTIFICATIONS;
                break;
            case "sms":
                state = Capabilities.sms(context);
                permission = Manifest.permission.RECEIVE_SMS;
                break;
            default:
                state = Capabilities.healthConnect(context);
                permission = "android.permission.health.READ_STEPS";
        }
        // false after a denial means Android will not show the dialog again (or never did).
        boolean canAskAgain = getActivity().shouldShowRequestPermissionRationale(permission);
        resolveGranted(call, Capabilities.GRANTED.equals(state), canAskAgain);
    }

    @PluginMethod
    public void openSettingsScreen(PluginCall call) {
        Context context = getContext();
        String screen = call.getString("screen", "");
        boolean opened;
        switch (screen) {
            case "notifications":
                opened = Capabilities.openNotificationSettings(context);
                break;
            case "channel":
                opened = Capabilities.openChannelSettings(context, call.getString("channelId"));
                break;
            case "health":
                opened = Capabilities.openHealthSettings(context);
                break;
            default:
                opened = Capabilities.openAppInfo(context);
        }
        if (opened) call.resolve();
        else call.reject("Could not open Settings");
    }

    private static void resolveGranted(PluginCall call, boolean granted, boolean canAskAgain) {
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("canAskAgain", canAskAgain);
        call.resolve(ret);
    }

    private static void resolveOpened(PluginCall call, boolean opened) {
        if (!opened) {
            call.reject("Could not open Settings");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("openedSettings", true);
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

    /** On-device Android app categories for the requested package names; stays on the device. */
    @PluginMethod
    @SuppressWarnings("deprecation") // FLAG_IS_GAME fallback when category is undefined
    public void getAppCategories(PluginCall call) {
        JSArray packages = call.getArray("packages");
        if (packages == null) {
            call.reject("packages is required");
            return;
        }
        PackageManager pm = getContext().getPackageManager();
        JSObject categories = new JSObject();
        int limit = Math.min(packages.length(), 500);
        try {
            for (int i = 0; i < limit; i++) {
                if (packages.isNull(i)) continue;
                String pkg = trim(packages.getString(i));
                if (pkg.isEmpty()) continue;
                try {
                    ApplicationInfo info = pm.getApplicationInfo(pkg, 0);
                    String name = null;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        name = ScreenTimePayload.osCategoryName(info.category);
                    }
                    if (name == null && (info.flags & ApplicationInfo.FLAG_IS_GAME) != 0) {
                        name = "game";
                    }
                    if (name != null) {
                        categories.put(pkg, name);
                    }
                } catch (PackageManager.NameNotFoundException ignored) {
                    // Not installed or not visible; skip.
                }
            }
        } catch (JSONException e) {
            call.reject("Invalid packages array", e);
            return;
        }
        JSObject ret = new JSObject();
        ret.put("categories", categories);
        call.resolve(ret);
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
