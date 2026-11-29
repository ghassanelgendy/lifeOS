package com.ghassanelgendy.lifeos

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit

/** Pure decisions of one Health Connect sync (unit-tested on the JVM). */
object HealthSyncRules {
    /** Health Connect only lets apps read back 30 days before access was first granted. */
    const val HISTORY_DAYS = 30L

    /** A deletion doesn't say which day it hit, so this many recent days are recounted. */
    const val DELETION_RECHECK_DAYS = 7L

    enum class Group(val key: String) { SLEEP("sleep"), DAILY("daily"), WORKOUTS("workouts") }

    enum class Outcome { UPLOADED, NO_CHANGES, NO_PERMISSION, PENDING_DATABASE, ERROR }

    data class Result(val outcome: Outcome, val count: Int = 0, val message: String? = null)

    /** Local midnight of the oldest day a sync reads. */
    fun historyStart(now: Instant, zone: ZoneId): Instant =
        now.atZone(zone).toLocalDate().minusDays(HISTORY_DAYS - 1).atStartOfDay(zone).toInstant()

    /** The dates to recount: those touched by changed records, plus recent ones after a deletion. */
    fun datesToRecount(touched: List<Instant>, hasDeletions: Boolean, now: Instant, zone: ZoneId): Set<LocalDate> {
        val today = now.atZone(zone).toLocalDate()
        val oldest = historyStart(now, zone).atZone(zone).toLocalDate()
        val dates = touched.map { it.atZone(zone).toLocalDate() }.toMutableSet()
        if (hasDeletions) {
            for (i in 0 until DELETION_RECHECK_DAYS) dates.add(today.minusDays(i))
        }
        return dates.filter { it >= oldest && it <= today }.toSortedSet()
    }

    /** Every date from the history start to today (first sync, or an expired changes token). */
    fun allDates(now: Instant, zone: ZoneId): Set<LocalDate> {
        val today = now.atZone(zone).toLocalDate()
        return (0 until HISTORY_DAYS).map { today.minusDays(it) }.toSortedSet()
    }

    /** Where to start reading so that sessions overlapping a changed one are seen too. */
    fun readStart(changedStarts: List<Instant>, now: Instant, zone: ZoneId): Instant {
        val floor = historyStart(now, zone)
        val first = changedStarts.minOrNull() ?: return floor
        return maxOf(floor, first.minus(1, ChronoUnit.DAYS))
    }

    /** PostgREST's answer when the table hasn't been created yet. */
    fun isMissingTable(httpCode: Int, body: String): Boolean =
        httpCode == 404 && (body.contains("PGRST205") || body.contains("42P01"))

    /** The status JSON read by src/lib/androidHealth/status.ts. */
    fun status(results: Map<Group, Result>, now: Long): JSONObject {
        val outcomes = results.values.map { it.outcome }
        val state = when {
            Outcome.ERROR in outcomes -> "error"
            Outcome.PENDING_DATABASE in outcomes -> "pending_database"
            outcomes.all { it == Outcome.NO_PERMISSION } -> "no_permission"
            Outcome.UPLOADED in outcomes -> "uploaded"
            else -> "no_changes"
        }
        val uploaded = JSONObject()
        for (group in Group.values()) {
            val result = results[group]
            uploaded.put(group.key, if (result?.outcome == Outcome.UPLOADED) result.count else 0)
        }
        val pending = results.filterValues { it.outcome == Outcome.PENDING_DATABASE }.keys.map { it.key }
        val message = results.values.firstOrNull { it.outcome == Outcome.ERROR }?.message
        val status = simpleStatus(state, now, message)
        return status.put("uploaded", uploaded).put("pending", JSONArray(pending))
    }

    fun simpleStatus(state: String, now: Long, message: String? = null): JSONObject {
        val o = JSONObject()
            .put("at", now)
            .put("state", state)
            .put("ok", state == "uploaded" || state == "no_changes")
        if (message != null) o.put("message", message)
        return o
    }
}
