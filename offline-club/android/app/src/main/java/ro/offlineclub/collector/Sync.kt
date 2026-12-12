package ro.offlineclub.collector

import android.content.Context
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.io.IOException
import java.util.concurrent.TimeUnit

/** One upload: from the last sent hour (or the last 7 days, the first time) until now. */
object Sync {
    private const val HOUR_MS = 3_600_000L
    private const val FIRST_SYNC_DAYS = 7L
    /** Re-send the last 2 hours each time: they were still filling up at the previous upload. */
    private const val OVERLAP_MS = 2 * HOUR_MS
    private const val WORK_NAME = "hourly-upload"

    sealed class Outcome {
        data class Sent(val rows: Int) : Outcome()
        data class Failed(val message: String, val retry: Boolean) : Outcome()
        object NotConnected : Outcome()
    }

    fun run(context: Context): Outcome {
        val prefs = Prefs(context)
        val token = prefs.token ?: return Outcome.NotConnected
        val reader = UsageReader(context)
        val api = SupabaseApi.fromBuildConfig()
        if (!reader.hasUsageAccess()) return fail(prefs, "Lipsește accesul la datele de utilizare.", retry = false)
        if (!api.isConfigured) return fail(prefs, "Aplicația nu are adresa serverului (local.properties).", retry = false)

        val now = System.currentTimeMillis()
        val start = if (prefs.sentUntilMs == 0L) now - FIRST_SYNC_DAYS * 24 * HOUR_MS else prefs.sentUntilMs - OVERLAP_MS
        // Whole hours only, so a re-sent hour is recomputed in full and never overwritten with less.
        val from = start - Math.floorMod(start, HOUR_MS)
        return try {
            val rows = reader.hourlyRows(from, now)
            val stored = if (rows.isEmpty()) 0 else api.submit(token, rows, reader::categoryOf)
            prefs.sentUntilMs = now
            prefs.lastSyncMs = now
            prefs.lastRows = stored
            prefs.lastError = null
            Outcome.Sent(stored)
        } catch (e: SupabaseApi.RevokedTokenException) {
            // Disconnected from the site: forget the token so the app asks for a new code.
            prefs.token = null
            cancel(context)
            fail(prefs, e.message ?: "Telefonul a fost deconectat.", retry = false)
        } catch (e: IOException) {
            fail(prefs, "Fără conexiune la server: ${e.message}", retry = true)
        } catch (_: SecurityException) {
            // Usage access was turned off while reading.
            fail(prefs, "Lipsește accesul la datele de utilizare.", retry = false)
        } catch (e: Exception) {
            // Anything else (a bad server answer, ...) must not crash the app when run from the screen.
            fail(prefs, "Trimiterea nu a reușit: ${e.message ?: e.javaClass.simpleName}", retry = true)
        }
    }

    private fun fail(prefs: Prefs, message: String, retry: Boolean): Outcome {
        prefs.lastError = message
        return Outcome.Failed(message, retry)
    }

    /** Hourly upload while connected; WorkManager keeps it across restarts. */
    fun schedule(context: Context) {
        val request = PeriodicWorkRequestBuilder<UploadWorker>(1, TimeUnit.HOURS)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK_NAME, ExistingPeriodicWorkPolicy.KEEP, request)
    }

    fun cancel(context: Context) {
        WorkManager.getInstance(context).cancelUniqueWork(WORK_NAME)
    }
}

class UploadWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result = when (val outcome = Sync.run(applicationContext)) {
        is Sync.Outcome.Sent, Sync.Outcome.NotConnected -> Result.success()
        is Sync.Outcome.Failed -> if (outcome.retry) Result.retry() else Result.failure()
    }
}
