package ro.offlineclub.collector

import android.content.Context

/** What the app remembers on the phone. Nothing here leaves the phone except the code. */
class Prefs(context: Context) {
    private val sp = context.getSharedPreferences("offline_club", Context.MODE_PRIVATE)

    var code: String?
        get() = sp.getString("code", null)
        set(value) = sp.edit().putString("code", value).apply()

    /** Data up to this time has been sent at least once. */
    var sentUntilMs: Long
        get() = sp.getLong("sent_until", 0L)
        set(value) = sp.edit().putLong("sent_until", value).apply()

    var lastSyncMs: Long
        get() = sp.getLong("last_sync", 0L)
        set(value) = sp.edit().putLong("last_sync", value).apply()

    var lastRows: Int
        get() = sp.getInt("last_rows", 0)
        set(value) = sp.edit().putInt("last_rows", value).apply()

    var lastError: String?
        get() = sp.getString("last_error", null)
        set(value) = sp.edit().putString("last_error", value).apply()

    fun disconnect() {
        sp.edit().clear().apply()
    }
}
