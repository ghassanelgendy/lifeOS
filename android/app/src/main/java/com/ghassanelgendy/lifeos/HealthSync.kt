package com.ghassanelgendy.lifeos

import android.content.Context
import android.util.Log
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.changes.DeletionChange
import androidx.health.connect.client.changes.UpsertionChange
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.ChangesTokenRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.ghassanelgendy.lifeos.HealthSyncRules.Group
import com.ghassanelgendy.lifeos.HealthSyncRules.Outcome
import com.ghassanelgendy.lifeos.HealthSyncRules.Result
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.Period
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import kotlin.reflect.KClass

/**
 * One Health Connect sync: what changed since the last changes token → [HealthMappers] → upload
 * with the user's own (natively refreshed) session. Used by [HealthSyncWorker] and "Sync now".
 *
 * Each group (sleep, steps+weight, workouts) has its own token, saved only after its upload
 * succeeded, so a failure is retried from the same point. With nothing new, no request is made.
 */
object HealthSync {
    private const val TAG = "LifeOSHealthSync"
    private const val KEY_STATE = "lifeos_health_state"
    private const val KEY_LAST_SYNC = "lifeos_health_last_sync"
    private const val BATCH = 500

    private class SignedOut : Exception()
    private class MissingTable : Exception()
    private class HttpFailure(code: Int) : Exception("HTTP $code")

    /** Records changed since a token: [full] means "read the whole history window again". */
    private class Delta(val full: Boolean, val upserts: List<Record>, val deletions: Boolean, val nextToken: String)

    /** Blocking; never call on the main thread. */
    @JvmStatic
    @Synchronized
    fun run(context: Context): JSONObject {
        val userId = NativeConfig.load(context).let { if (it.isComplete) it.userId else null }
        val now = System.currentTimeMillis()
        val status = try {
            if (userId == null) {
                HealthSyncRules.simpleStatus("signed_out", now)
            } else if (HealthConnect.availability(context) != HealthConnect.AVAILABLE) {
                HealthSyncRules.simpleStatus("unavailable", now)
            } else {
                runBlocking { sync(context, userId, now) }
            }
        } catch (e: SignedOut) {
            HealthSyncRules.simpleStatus("signed_out", now)
        } catch (e: Exception) {
            Log.e(TAG, "Health sync failed", e)
            HealthSyncRules.simpleStatus("error", now, e.javaClass.simpleName)
        }
        // Not recorded if the user signed out (or changed) while this ran.
        if (userId != null && NativeConfig.load(context).userId == userId) {
            // When new sleep last reached the server, so the app knows to refetch it.
            val sleepUploaded = (status.optJSONObject("uploaded")?.optInt("sleep") ?: 0) > 0
            val sleepAt = if (sleepUploaded) now else lastStatus(context)?.optLong("sleepUpdatedAt") ?: 0L
            if (sleepAt > 0) status.put("sleepUpdatedAt", sleepAt)
            NativeConfig.prefs(context).edit()
                .putString(KEY_LAST_SYNC, status.put("userId", userId).toString()).apply()
        }
        return status
    }

    /** The last sync of the signed-in user, or null. */
    @JvmStatic
    fun lastStatus(context: Context): JSONObject? {
        val raw = NativeConfig.prefs(context).getString(KEY_LAST_SYNC, null) ?: return null
        return try {
            JSONObject(raw).takeIf { it.optString("userId") == NativeConfig.load(context).userId }
        } catch (e: Exception) {
            null
        }
    }

    /** Sign-out: forget tokens and what was uploaded for the previous user. */
    @JvmStatic
    fun clear(context: Context) {
        NativeConfig.prefs(context).edit().remove(KEY_STATE).remove(KEY_LAST_SYNC).apply()
    }

    private suspend fun sync(context: Context, userId: String, now: Long): JSONObject {
        val granted = HealthConnect.grantedPermissions(context)
        val client = HealthConnect.client(context)
        val state = loadState(context, userId)
        val instant = Instant.ofEpochMilli(now)
        val zone = ZoneId.systemDefault()
        val auth = lazy { NativeSession.get(context)?.takeIf { it.userId == userId } ?: throw SignedOut() }

        val results = LinkedHashMap<Group, Result>()
        suspend fun group(group: Group, allowed: Boolean, block: suspend () -> Int) {
            results[group] = if (!allowed) Result(Outcome.NO_PERMISSION) else try {
                val count = block()
                Result(if (count > 0) Outcome.UPLOADED else Outcome.NO_CHANGES, count)
            } catch (e: SignedOut) {
                throw e
            } catch (e: CancellationException) {
                throw e
            } catch (e: MissingTable) {
                Result(Outcome.PENDING_DATABASE)
            } catch (e: Exception) {
                Log.w(TAG, "${group.key} sync failed", e)
                Result(Outcome.ERROR, message = if (e is HttpFailure) e.message else e.javaClass.simpleName)
            }
        }

        group(Group.SLEEP, HealthConnect.SLEEP in granted) {
            syncSleep(client, state, instant, zone, auth)
        }
        // Steps and weight share a row, so both permissions are needed to write it without erasing one.
        val daily = buildSet<KClass<out Record>> {
            if (HealthConnect.STEPS in granted) add(StepsRecord::class)
            if (HealthConnect.WEIGHT in granted) add(WeightRecord::class)
        }
        group(Group.DAILY, daily.size == 2) { syncDaily(client, state, instant, zone, auth) }
        group(Group.WORKOUTS, HealthConnect.EXERCISE in granted) {
            syncWorkouts(client, state, instant, zone, auth)
        }

        saveState(context, userId, state)
        return HealthSyncRules.status(results, now)
    }

    private suspend fun syncSleep(
        client: HealthConnectClient,
        state: JSONObject,
        now: Instant,
        zone: ZoneId,
        auth: Lazy<NativeSession.Auth>,
    ): Int {
        val delta = delta(client, state, Group.SLEEP, setOf(SleepSessionRecord::class))
        val changed = delta.upserts.filterIsInstance<SleepSessionRecord>()
        var count = 0
        if (delta.full || changed.isNotEmpty()) {
            val from = HealthSyncRules.readStart(if (delta.full) emptyList() else changed.map { it.startTime }, now, zone)
            var sessions = readAll(client, SleepSessionRecord::class, from, now).map { r ->
                HealthMappers.Sleep(r.startTime, r.endTime, r.stages.map { HealthMappers.Stage(it.startTime, it.endTime, it.stage) })
            }
            // Only the nights that changed (with whatever overlaps them, for de-duplication).
            if (!delta.full) {
                sessions = sessions.filter { s -> changed.any { s.start < it.endTime && it.startTime < s.end } }
            }
            val segments = HealthMappers.sleepSegments(sessions)
            for (batch in segments.chunked(BATCH)) {
                val a = auth.value
                val res = Http.postJson(
                    a.config.supabaseUrl + "/functions/v1/upload-sleep",
                    a.headers(), HealthMappers.sleepPayload(a.userId, batch).toString(),
                )
                if (!res.ok()) throw HttpFailure(res.code)
            }
            count = segments.size
        }
        commitToken(state, Group.SLEEP, delta.nextToken)
        return count
    }

    private suspend fun syncDaily(
        client: HealthConnectClient,
        state: JSONObject,
        now: Instant,
        zone: ZoneId,
        auth: Lazy<NativeSession.Auth>,
    ): Int {
        val delta = delta(client, state, Group.DAILY, setOf(StepsRecord::class, WeightRecord::class))
        val dates: Set<LocalDate> = if (delta.full) {
            HealthSyncRules.allDates(now, zone)
        } else {
            val touched = delta.upserts.flatMap {
                when (it) {
                    is StepsRecord -> listOf(it.startTime, it.endTime.minusMillis(1))
                    is WeightRecord -> listOf(it.time)
                    else -> emptyList()
                }
            }
            HealthSyncRules.datesToRecount(touched, delta.deletions, now, zone)
        }
        var count = 0
        val uploaded = state.optJSONObject("uploadedDays") ?: JSONObject()
        if (dates.isNotEmpty()) {
            val first = dates.minOf { it }
            // aggregate, not a sum of records: Health Connect removes double counting across apps.
            val steps = client.aggregateGroupByPeriod(
                AggregateGroupByPeriodRequest(
                    metrics = setOf(StepsRecord.COUNT_TOTAL),
                    timeRangeFilter = TimeRangeFilter.between(first.atStartOfDay(), now.atZone(zone).toLocalDateTime()),
                    timeRangeSlicer = Period.ofDays(1),
                ),
            ).mapNotNull { bucket ->
                bucket.result[StepsRecord.COUNT_TOTAL]?.let { bucket.startTime.toLocalDate() to it }
            }.toMap()
            val weights = readAll(client, WeightRecord::class, first.atStartOfDay(zone).toInstant(), now)
                .map { HealthMappers.Weight(it.time, it.weight.inKilograms) }
            val changed = HealthMappers.changedDays(HealthMappers.days(dates, steps, weights, zone), uploaded)
            if (changed.isNotEmpty()) {
                val a = auth.value
                upsert(a, "health_daily", "user_id,date", HealthMappers.dayRows(a.userId, changed))
                for (day in changed) uploaded.put(day.date.toString(), HealthMappers.signature(day))
            }
            count = changed.size
        }
        // Keep only the dates a later sync can still touch.
        val oldest = HealthSyncRules.historyStart(now, zone).atZone(zone).toLocalDate().toString()
        for (key in uploaded.keys().asSequence().toList()) if (key < oldest) uploaded.remove(key)
        state.put("uploadedDays", uploaded)
        commitToken(state, Group.DAILY, delta.nextToken)
        return count
    }

    private suspend fun syncWorkouts(
        client: HealthConnectClient,
        state: JSONObject,
        now: Instant,
        zone: ZoneId,
        auth: Lazy<NativeSession.Auth>,
    ): Int {
        val delta = delta(client, state, Group.WORKOUTS, setOf(ExerciseSessionRecord::class))
        val records = if (delta.full) {
            readAll(client, ExerciseSessionRecord::class, HealthSyncRules.historyStart(now, zone), now)
        } else {
            delta.upserts.filterIsInstance<ExerciseSessionRecord>()
        }
        val names = ExerciseSessionRecord.EXERCISE_TYPE_STRING_TO_INT_MAP.entries.associate { it.value to it.key }
        val workouts = records.map {
            HealthMappers.Workout(it.metadata.id, it.startTime, it.endTime, names[it.exerciseType] ?: "other_workout", it.title)
        }
        var count = 0
        if (workouts.isNotEmpty()) {
            val a = auth.value
            val rows = HealthMappers.workoutRows(a.userId, workouts)
            upsert(a, "health_workouts", "user_id,source_id", rows)
            count = rows.length()
        }
        commitToken(state, Group.WORKOUTS, delta.nextToken)
        return count
    }

    private suspend fun delta(
        client: HealthConnectClient,
        state: JSONObject,
        group: Group,
        types: Set<KClass<out Record>>,
    ): Delta {
        var token = state.optJSONObject("tokens")?.optString(group.key).orEmpty()
        if (token.isNotEmpty()) {
            val upserts = mutableListOf<Record>()
            var deletions = false
            while (true) {
                val page = client.getChanges(token)
                if (page.changesTokenExpired) break // unused for ~30 days: start over
                for (change in page.changes) {
                    if (change is UpsertionChange) upserts.add(change.record)
                    if (change is DeletionChange) deletions = true
                }
                token = page.nextChangesToken
                if (!page.hasMore) return Delta(false, upserts, deletions, token)
            }
        }
        // Taken before reading, so records written during the read show up next time.
        return Delta(true, emptyList(), false, client.getChangesToken(ChangesTokenRequest(recordTypes = types)))
    }

    private suspend fun <T : Record> readAll(
        client: HealthConnectClient,
        type: KClass<T>,
        from: Instant,
        to: Instant,
    ): List<T> {
        val out = mutableListOf<T>()
        var page: String? = null
        do {
            // A day of margin ahead covers records stamped slightly in the future.
            val response = client.readRecords(
                ReadRecordsRequest(
                    recordType = type,
                    timeRangeFilter = TimeRangeFilter.between(from, to.plus(1, ChronoUnit.DAYS)),
                    pageToken = page,
                ),
            )
            out.addAll(response.records)
            page = response.pageToken
        } while (!page.isNullOrEmpty())
        return out
    }

    private fun upsert(auth: NativeSession.Auth, table: String, conflict: String, rows: JSONArray) {
        val headers = HashMap(auth.headers())
        headers["Prefer"] = "resolution=merge-duplicates,return=minimal"
        for (start in 0 until rows.length() step BATCH) {
            val batch = JSONArray()
            for (i in start until minOf(start + BATCH, rows.length())) batch.put(rows.get(i))
            val res = Http.postJson(
                "${auth.config.supabaseUrl}/rest/v1/$table?on_conflict=$conflict", headers, batch.toString(),
            )
            if (HealthSyncRules.isMissingTable(res.code, res.body)) throw MissingTable()
            if (!res.ok()) throw HttpFailure(res.code)
        }
    }

    private fun commitToken(state: JSONObject, group: Group, token: String) {
        val tokens = state.optJSONObject("tokens") ?: JSONObject()
        state.put("tokens", tokens.put(group.key, token))
    }

    private fun loadState(context: Context, userId: String): JSONObject {
        val raw = NativeConfig.prefs(context).getString(KEY_STATE, null)
        val state = try {
            raw?.let { JSONObject(it) }
        } catch (e: Exception) {
            null
        }
        return state?.takeIf { it.optString("userId") == userId } ?: JSONObject().put("userId", userId)
    }

    private fun saveState(context: Context, userId: String, state: JSONObject) {
        if (NativeConfig.load(context).userId != userId) return
        NativeConfig.prefs(context).edit().putString(KEY_STATE, state.toString()).apply()
    }
}
