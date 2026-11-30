package com.ghassanelgendy.lifeos;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

/**
 * Granted state and settings screens for the capabilities on the permissions onboarding screen
 * (src/lib/androidPermissions.ts holds the matching ids and states).
 */
final class Capabilities {
    static final String GRANTED = "granted";
    static final String DENIED = "denied";
    static final String UNAVAILABLE = "unavailable";

    /** From Android 14 Health Connect is part of the platform and uses runtime permissions. */
    static final int HEALTH_MIN_SDK = 34;

    /** Data types the app reads; background read is requested too but isn't needed to count as granted. */
    private static final String[] HEALTH_DATA = {
            "android.permission.health.READ_STEPS",
            "android.permission.health.READ_SLEEP",
            "android.permission.health.READ_WEIGHT",
            "android.permission.health.READ_EXERCISE",
    };

    private Capabilities() {}

    static boolean has(Context context, String permission) {
        return ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED;
    }

    static String notifications(Context context) {
        boolean permitted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
                || has(context, Manifest.permission.POST_NOTIFICATIONS);
        return state(permitted && NotificationManagerCompat.from(context).areNotificationsEnabled());
    }

    static String sms(Context context) {
        return state(has(context, Manifest.permission.RECEIVE_SMS) && has(context, Manifest.permission.READ_SMS));
    }

    static String usageAccess(Context context) {
        return state(ScreenTimeWorker.hasUsageStatsPermission(context));
    }

    static String healthConnect(Context context) {
        String availability = HealthConnect.availability(context);
        if (HealthConnect.UNSUPPORTED.equals(availability)) return UNAVAILABLE;
        if (HealthConnect.NEEDS_INSTALL.equals(availability)) return DENIED;
        // Android 9-13: the Health Connect app holds the grants, not the system.
        if (Build.VERSION.SDK_INT < HEALTH_MIN_SDK) return state(HealthConnect.hasAllData(context));
        for (String permission : HEALTH_DATA) {
            if (!has(context, permission)) return DENIED;
        }
        return GRANTED;
    }

    static String battery(Context context) {
        PowerManager power = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        if (power == null) return UNAVAILABLE;
        return state(power.isIgnoringBatteryOptimizations(context.getPackageName()));
    }

    /** False for APKs installed from a browser or file manager: Android restricts their SMS access. */
    @SuppressWarnings("deprecation")
    static boolean installedFromStore(Context context) {
        try {
            PackageManager pm = context.getPackageManager();
            String installer = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? pm.getInstallSourceInfo(context.getPackageName()).getInstallingPackageName()
                    : pm.getInstallerPackageName(context.getPackageName());
            return "com.android.vending".equals(installer);
        } catch (Exception e) {
            return false;
        }
    }

    static boolean openAppInfo(Context context) {
        return start(context, new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, packageUri(context)));
    }

    static boolean openNotificationSettings(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, context.getPackageName());
            if (start(context, intent)) return true;
        }
        return openAppInfo(context);
    }

    /** One channel's settings (Android 8+), else the app's notification settings. */
    static boolean openChannelSettings(Context context, String channelId) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && channelId != null && !channelId.isEmpty()) {
            Intent intent = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, context.getPackageName())
                    .putExtra(Settings.EXTRA_CHANNEL_ID, channelId);
            if (start(context, intent)) return true;
        }
        return openNotificationSettings(context);
    }

    /** Usage access, preselecting this app where the device supports it. */
    static boolean openUsageAccessSettings(Context context) {
        return start(context, new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, packageUri(context)))
                || start(context, new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
    }

    /** The system "let app always run in background?" dialog, else the optimisation list. */
    /** The system list, where the user picks lifeOS. Play does not allow asking for the exemption directly. */
    static boolean openBatterySettings(Context context) {
        return start(context, new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
                || start(context, new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, packageUri(context)));
    }

    static boolean openHealthSettings(Context context) {
        if (Build.VERSION.SDK_INT >= HEALTH_MIN_SDK) {
            Intent intent = new Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS")
                    .putExtra(Intent.EXTRA_PACKAGE_NAME, context.getPackageName());
            if (start(context, intent)) return true;
        } else if (HealthConnect.AVAILABLE.equals(HealthConnect.availability(context))) {
            if (start(context, HealthConnect.manageDataIntent(context))) return true;
        }
        return openAppInfo(context);
    }

    private static Uri packageUri(Context context) {
        return Uri.fromParts("package", context.getPackageName(), null);
    }

    private static boolean start(Context context, Intent intent) {
        try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private static String state(boolean granted) {
        return granted ? GRANTED : DENIED;
    }
}
