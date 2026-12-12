package ro.offlineclub.collector

import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.temporal.ChronoUnit
import kotlin.math.roundToInt

/** One usage event, as read from UsageStatsManager (kept as plain data so the logic is testable). */
data class UsageEvent(val timeMs: Long, val packageName: String, val className: String?, val type: Int)

/** One row for screen_time_hourly. `day` is the local date, YYYY-MM-DD. */
data class HourRow(val packageName: String, val day: String, val hour: Int, val minutes: Int)

/**
 * Turns foreground/background events into minutes per app per local hour.
 * An app is in the foreground from its first resumed activity until its last one pauses or stops,
 * or until the screen turns off. Intervals that cross an hour boundary are split between the hours.
 *
 * `events` may start before `windowStartMs` (a lookback), so an app that was already in the foreground
 * at the window start is known. Only time inside [windowStartMs, windowEndMs) is counted, so no row is
 * ever produced for an hour before the window (a partial earlier hour would overwrite good data on the server).
 */
object HourlyAggregator {
    // Same values as UsageEvents.Event constants.
    const val RESUMED = 1 // ACTIVITY_RESUMED (MOVE_TO_FOREGROUND before API 29)
    const val PAUSED = 2 // ACTIVITY_PAUSED (MOVE_TO_BACKGROUND)
    const val SCREEN_NON_INTERACTIVE = 16
    const val KEYGUARD_SHOWN = 17
    const val ACTIVITY_STOPPED = 23
    const val DEVICE_SHUTDOWN = 26

    private data class Key(val packageName: String, val day: String, val hour: Int)

    fun aggregate(
        events: List<UsageEvent>,
        windowEndMs: Long,
        zone: ZoneId,
        ignore: Set<String> = emptySet(),
        windowStartMs: Long = Long.MIN_VALUE,
    ): List<HourRow> {
        val open = HashMap<String, MutableSet<String>>()
        val startedAt = HashMap<String, Long>()
        val totals = HashMap<Key, Long>()

        fun close(pkg: String, at: Long) {
            val start = startedAt.remove(pkg) ?: return
            open.remove(pkg)
            addInterval(totals, pkg, maxOf(start, windowStartMs), minOf(at, windowEndMs), zone)
        }

        fun closeAll(at: Long) {
            for (pkg in startedAt.keys.toList()) close(pkg, at)
        }

        for (e in events.sortedBy { it.timeMs }) {
            if (e.packageName in ignore) continue
            when (e.type) {
                RESUMED -> {
                    val classes = open.getOrPut(e.packageName) { mutableSetOf() }
                    if (classes.isEmpty()) startedAt[e.packageName] = e.timeMs
                    classes.add(e.className ?: "")
                }
                PAUSED, ACTIVITY_STOPPED -> {
                    val classes = open[e.packageName] ?: continue
                    classes.remove(e.className ?: "")
                    if (classes.isEmpty()) close(e.packageName, e.timeMs)
                }
                SCREEN_NON_INTERACTIVE, KEYGUARD_SHOWN, DEVICE_SHUTDOWN -> closeAll(e.timeMs)
            }
        }
        closeAll(windowEndMs)

        return totals.mapNotNull { (k, ms) ->
            val minutes = (ms / 60_000.0).roundToInt().coerceAtMost(60)
            if (minutes >= 1) HourRow(k.packageName, k.day, k.hour, minutes) else null
        }.sortedWith(compareBy({ it.day }, { it.hour }, { it.packageName }))
    }

    private fun addInterval(totals: HashMap<Key, Long>, pkg: String, startMs: Long, endMs: Long, zone: ZoneId) {
        if (endMs <= startMs) return
        var cursor = ZonedDateTime.ofInstant(Instant.ofEpochMilli(startMs), zone)
        val end = Instant.ofEpochMilli(endMs)
        while (cursor.toInstant().isBefore(end)) {
            val hourStart = cursor.truncatedTo(ChronoUnit.HOURS)
            val nextHour = hourStart.plusHours(1)
            val sliceEnd = if (nextHour.toInstant().isBefore(end)) nextHour.toInstant() else end
            val key = Key(pkg, hourStart.toLocalDate().toString(), hourStart.hour)
            totals[key] = (totals[key] ?: 0L) + (sliceEnd.toEpochMilli() - cursor.toInstant().toEpochMilli())
            cursor = nextHour
        }
    }
}
