package com.ghassanelgendy.lifeos

import androidx.health.connect.client.records.SleepSessionRecord
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import kotlin.math.roundToInt
import kotlin.math.roundToLong

/**
 * Pure Health Connect → lifeOS mapping (no Android runtime calls; unit-tested on the JVM).
 * [HealthSync] reads the records and uploads what these functions build.
 */
object HealthMappers {
    /** `upload-sleep` reads durations above this as seconds. */
    const val MAX_SEGMENT_MINUTES = 1000L

    data class Stage(val start: Instant, val end: Instant, val type: Int)
    data class Sleep(val start: Instant, val end: Instant, val stages: List<Stage>)
    data class Weight(val time: Instant, val kg: Double)
    data class Day(val date: LocalDate, val steps: Long?, val weightKg: Double?)
    data class Workout(
        val id: String,
        val start: Instant,
        val end: Instant,
        val type: String,
        val title: String?,
    )

    /** The stage names `sleep_stages.stage` allows. */
    fun stageName(type: Int): String = when (type) {
        SleepSessionRecord.STAGE_TYPE_DEEP -> "Deep"
        SleepSessionRecord.STAGE_TYPE_REM -> "REM"
        SleepSessionRecord.STAGE_TYPE_AWAKE,
        SleepSessionRecord.STAGE_TYPE_AWAKE_IN_BED,
        SleepSessionRecord.STAGE_TYPE_OUT_OF_BED -> "Awake"
        else -> "Core" // light, "sleeping" and unknown
    }

    /**
     * A watch and a phone often both record the same night. Of overlapping sessions keep the one
     * with the most stages (then the longest), so a night isn't counted twice.
     */
    fun withoutOverlaps(sessions: List<Sleep>): List<Sleep> {
        val best = sessions.sortedWith(
            compareByDescending<Sleep> { it.stages.size }
                .thenByDescending { it.end.epochSecond - it.start.epochSecond }
                .thenBy { it.start },
        )
        val kept = mutableListOf<Sleep>()
        for (s in best) {
            if (kept.none { s.start < it.end && it.start < s.end }) kept.add(s)
        }
        return kept.sortedBy { it.start }
    }

    /** `segments` for the upload-sleep function. A session without stages is one "Core" segment. */
    fun sleepSegments(sessions: List<Sleep>): List<JSONObject> {
        // The server upserts on (user_id, started_at): one row per start, or the whole batch fails.
        val byStart = LinkedHashMap<String, JSONObject>()
        for (session in withoutOverlaps(sessions)) {
            val stages = session.stages.ifEmpty {
                listOf(Stage(session.start, session.end, SleepSessionRecord.STAGE_TYPE_SLEEPING))
            }
            for (stage in stages.sortedBy { it.start }) {
                val minutes = ((stage.end.epochSecond - stage.start.epochSecond) / 60.0).roundToLong()
                if (minutes < 1) continue
                val started = iso(stage.start)
                byStart[started] = JSONObject()
                    .put("Started", started)
                    .put("Ended", iso(stage.end))
                    .put("Duration", minOf(minutes, MAX_SEGMENT_MINUTES))
                    .put("Name", stageName(stage.type))
            }
        }
        return byStart.values.toList()
    }

    fun sleepPayload(userId: String, segments: List<JSONObject>): JSONObject =
        JSONObject().put("user_id", userId).put("segments", JSONArray(segments))

    /**
     * One row per requested date that has data: the aggregated step count and the day's last weight
     * (local time).
     */
    fun days(
        dates: Collection<LocalDate>,
        steps: Map<LocalDate, Long>,
        weights: List<Weight>,
        zone: ZoneId,
    ): List<Day> {
        val lastWeight = weights.sortedBy { it.time }
            .associate { it.time.atZone(zone).toLocalDate() to (it.kg * 100).roundToInt() / 100.0 }
        return dates.toSortedSet().mapNotNull { date ->
            val day = Day(date, steps[date], lastWeight[date])
            if (day.steps == null && day.weightKg == null) null else day
        }
    }

    /** What was uploaded for a date, to skip rows that haven't changed. */
    fun signature(day: Day): String = "${day.steps ?: ""}|${day.weightKg ?: ""}"

    fun changedDays(days: List<Day>, uploaded: JSONObject): List<Day> =
        days.filter { uploaded.optString(it.date.toString()) != signature(it) }

    /** Rows for `health_daily` (primary key user_id, date). */
    fun dayRows(userId: String, days: List<Day>): JSONArray = JSONArray(
        days.map {
            // Every row carries the same keys: PostgREST requires that in a bulk insert.
            JSONObject()
                .put("user_id", userId)
                .put("date", it.date.toString())
                .put("steps", it.steps ?: JSONObject.NULL)
                .put("weight_kg", it.weightKg ?: JSONObject.NULL)
        },
    )

    /** Rows for `health_workouts` (primary key user_id, source_id = Health Connect record id). */
    fun workoutRows(userId: String, workouts: List<Workout>): JSONArray = JSONArray(
        workouts.associateBy { it.id }.values.map {
            JSONObject()
                .put("user_id", userId)
                .put("source_id", it.id)
                .put("started_at", iso(it.start))
                .put("ended_at", iso(it.end))
                .put("duration_minutes", maxOf(0L, ((it.end.epochSecond - it.start.epochSecond) / 60.0).roundToLong()))
                .put("exercise_type", it.type)
                .put("title", it.title?.trim()?.takeIf { t -> t.isNotEmpty() } ?: JSONObject.NULL)
        },
    )

    private fun iso(instant: Instant): String = instant.truncatedTo(ChronoUnit.SECONDS).toString()
}
