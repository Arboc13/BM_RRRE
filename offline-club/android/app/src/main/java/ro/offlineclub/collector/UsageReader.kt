package ro.offlineclub.collector

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process
import java.time.ZoneId

/** Reads phone usage. Needs the "Usage access" permission, granted by the user in Settings. */
class UsageReader(private val context: Context) {

    fun hasUsageAccess(): Boolean {
        val ops = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        } else {
            @Suppress("DEPRECATION")
            ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    /** Minutes per app per local hour between the two times. Our own app and the home screen are left out. */
    fun hourlyRows(fromMs: Long, toMs: Long): List<HourRow> {
        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val events = ArrayList<UsageEvent>()
        val iterator = usm.queryEvents(fromMs, toMs)
        val e = UsageEvents.Event()
        while (iterator.hasNextEvent()) {
            iterator.getNextEvent(e)
            events.add(UsageEvent(e.timeStamp, e.packageName, e.className, e.eventType))
        }
        return HourlyAggregator.aggregate(events, toMs, ZoneId.systemDefault(), ignoredPackages())
    }

    /**
     * The app's category as the site expects it: game, social, video, audio, or null.
     * The site maps known apps (TikTok, YouTube, Netflix, Spotify, ...) with its own list first.
     */
    fun categoryOf(packageName: String): String? = try {
        val info = context.packageManager.getApplicationInfo(packageName, 0)
        when (info.category) {
            ApplicationInfo.CATEGORY_GAME -> "game"
            ApplicationInfo.CATEGORY_SOCIAL -> "social"
            ApplicationInfo.CATEGORY_VIDEO -> "video"
            ApplicationInfo.CATEGORY_AUDIO -> "audio"
            else -> null
        }
    } catch (_: PackageManager.NameNotFoundException) {
        null
    }

    private fun ignoredPackages(): Set<String> {
        val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        val launcher = context.packageManager.resolveActivity(home, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName
        return setOfNotNull(context.packageName, launcher, "com.android.systemui")
    }
}
