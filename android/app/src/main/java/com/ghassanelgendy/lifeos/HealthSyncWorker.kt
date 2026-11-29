package com.ghassanelgendy.lifeos

import android.content.Context
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequest
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

/**
 * Periodic (3h, network-constrained) Health Connect sync. Does nothing, and leaves the last status
 * alone, unless background reads are allowed; "Sync now" works without them.
 */
class HealthSyncWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        if (HealthConnect.BACKGROUND !in HealthConnect.grantedPermissions(applicationContext)) {
            return Result.success()
        }
        val status = HealthSync.run(applicationContext)
        // Network/server errors retry with WorkManager backoff.
        return if (status.optString("state") == "error" && runAttemptCount < 3) Result.retry() else Result.success()
    }

    companion object {
        private const val UNIQUE_NAME = "LifeOSHealthSyncWork"
        private const val PERIOD_HOURS = 3L

        @JvmStatic
        fun schedule(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .setRequiresBatteryNotLow(true)
                .build()
            val request = PeriodicWorkRequest.Builder(HealthSyncWorker::class.java, PERIOD_HOURS, TimeUnit.HOURS)
                .setConstraints(constraints)
                .build()
            WorkManager.getInstance(context)
                .enqueueUniquePeriodicWork(UNIQUE_NAME, ExistingPeriodicWorkPolicy.KEEP, request)
        }

        @JvmStatic
        fun cancel(context: Context) {
            WorkManager.getInstance(context).cancelUniqueWork(UNIQUE_NAME)
        }
    }
}
