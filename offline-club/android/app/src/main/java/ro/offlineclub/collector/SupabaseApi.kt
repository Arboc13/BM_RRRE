package ro.offlineclub.collector

import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/**
 * Sends hourly rows to the site through the submit_screen_time RPC (migration 20261212000004_rpc.sql).
 * Only the public anon key is used; the pairing code proves which account the data belongs to.
 */
class SupabaseApi(private val baseUrl: String, private val anonKey: String) {

    class InvalidCodeException : Exception("Codul de conectare nu e valid sau a expirat.")

    val isConfigured: Boolean get() = baseUrl.startsWith("https://") && anonKey.isNotBlank()

    /** Returns how many rows the server stored. Sends in chunks to stay under the RPC's 5000-row limit. */
    fun submit(code: String, rows: List<HourRow>, categoryOf: (String) -> String?): Int {
        var stored = 0
        for (chunk in rows.chunked(MAX_ROWS)) stored += post(code, chunk, categoryOf)
        return stored
    }

    private fun post(code: String, rows: List<HourRow>, categoryOf: (String) -> String?): Int {
        val payload = JSONArray()
        val categories = HashMap<String, String?>()
        for (r in rows) {
            val category = categories.getOrPut(r.packageName) { categoryOf(r.packageName) }
            payload.put(
                JSONObject()
                    .put("app_package", r.packageName)
                    .put("app_category", category ?: JSONObject.NULL)
                    .put("day", r.day)
                    .put("hour", r.hour)
                    .put("minutes", r.minutes),
            )
        }
        val body = JSONObject().put("p_code", code).put("p_rows", payload).toString().toByteArray()

        val conn = URL("${baseUrl.trimEnd('/')}/rest/v1/rpc/submit_screen_time").openConnection() as HttpURLConnection
        try {
            conn.requestMethod = "POST"
            conn.connectTimeout = 15_000
            conn.readTimeout = 30_000
            conn.doOutput = true
            conn.setRequestProperty("apikey", anonKey)
            conn.setRequestProperty("Authorization", "Bearer $anonKey")
            conn.setRequestProperty("Content-Type", "application/json")
            conn.outputStream.use { it.write(body) }

            val status = conn.responseCode
            val text = (if (status in 200..299) conn.inputStream else conn.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            if (status in 200..299) return text.trim().toIntOrNull() ?: rows.size
            // Postgres errcode 28000 = invalid or expired pairing code (raised by the RPC).
            if (text.contains("\"28000\"")) throw InvalidCodeException()
            throw IOException("Serverul a răspuns $status: ${text.take(200)}")
        } finally {
            conn.disconnect()
        }
    }

    companion object {
        const val MAX_ROWS = 4000

        fun fromBuildConfig() = SupabaseApi(BuildConfig.SUPABASE_URL, BuildConfig.SUPABASE_ANON_KEY)
    }
}
