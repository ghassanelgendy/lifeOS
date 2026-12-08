package com.ghassanelgendy.lifeos

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout

/**
 * Health Connect availability and permissions, callable from Java. Health Connect is part of the
 * system from Android 14, a Play Store app on Android 9–13, and unsupported below that.
 */
object HealthConnect {
    const val AVAILABLE = "available"
    const val NEEDS_INSTALL = "needs_install"
    const val UNSUPPORTED = "unsupported"

    private const val PROVIDER = "com.google.android.apps.healthdata"
    private const val MIN_SDK = Build.VERSION_CODES.P

    // Lazy: the record classes need java.time, so they must not load before they are needed.
    val STEPS by lazy { HealthPermission.getReadPermission(StepsRecord::class) }
    val SLEEP by lazy { HealthPermission.getReadPermission(SleepSessionRecord::class) }
    val WEIGHT by lazy { HealthPermission.getReadPermission(WeightRecord::class) }
    val EXERCISE by lazy { HealthPermission.getReadPermission(ExerciseSessionRecord::class) }
    const val BACKGROUND = "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND"

    private val DATA: Set<String> by lazy { setOf(STEPS, SLEEP, WEIGHT, EXERCISE) }

    @JvmStatic
    fun availability(context: Context): String {
        if (Build.VERSION.SDK_INT < MIN_SDK) return UNSUPPORTED
        return when (HealthConnectClient.getSdkStatus(context, PROVIDER)) {
            HealthConnectClient.SDK_AVAILABLE -> AVAILABLE
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> NEEDS_INSTALL
            else -> UNSUPPORTED
        }
    }

    fun client(context: Context): HealthConnectClient = HealthConnectClient.getOrCreate(context)

    /** Blocking (a quick binder call); empty when Health Connect is unavailable or unresponsive. */
    @JvmStatic
    fun grantedPermissions(context: Context): Set<String> {
        if (availability(context) != AVAILABLE) return emptySet()
        return try {
            runBlocking { withTimeout(5_000) { client(context).permissionController.getGrantedPermissions() } }
        } catch (e: Exception) {
            emptySet()
        }
    }

    /** "granted" (all data types), "partial" or "denied". Background read is separate. */
    @JvmStatic
    fun permissionState(granted: Set<String>): String = when {
        granted.isEmpty() -> "denied"
        granted.containsAll(DATA) -> "granted"
        DATA.any { it in granted } -> "partial"
        else -> "denied"
    }

    @JvmStatic
    fun hasAllData(context: Context): Boolean = permissionState(grantedPermissions(context)) == "granted"

    /** Whether this phone's Health Connect offers background reads at all. */
    @JvmStatic
    fun backgroundSupported(context: Context): Boolean {
        if (availability(context) != AVAILABLE) return false
        return try {
            client(context).features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND) ==
                HealthConnectFeatures.FEATURE_STATUS_AVAILABLE
        } catch (e: Exception) {
            false
        }
    }

    /** Android 9–13: the Health Connect app's own permission dialog. */
    @JvmStatic
    fun permissionRequestIntent(context: Context): Intent =
        PermissionController.createRequestPermissionResultContract().createIntent(context, DATA + BACKGROUND)

    @JvmStatic
    fun manageDataIntent(context: Context): Intent = HealthConnectClient.getHealthConnectManageDataIntent(context)

    /** Play Store listing that continues into Health Connect onboarding; web page as a fallback. */
    @JvmStatic
    fun openStore(context: Context): Boolean {
        val market = Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$PROVIDER&url=healthconnect%3A%2F%2Fonboarding"))
            .setPackage("com.android.vending")
            .putExtra("overlay", true)
            .putExtra("callerId", context.packageName)
        val web = Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=$PROVIDER"))
        for (intent in listOf(market, web)) {
            try {
                context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                return true
            } catch (e: Exception) {
                // try the next one
            }
        }
        return false
    }
}
