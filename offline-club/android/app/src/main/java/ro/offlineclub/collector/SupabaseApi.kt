package ro.offlineclub.collector

import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/**
 * Talks to the Supabase RPCs from migration 20261212000006_device_tokens.sql with the public anon key:
 * pair_device (code -> device token), ingest_usage (hourly rows) and unpair_device.
 * The device token is the only credential; the server stores just its hash.
 */
class SupabaseApi(private val baseUrl: String, private val anonKey: String) {

    class WrongCodeException : Exception("Cod greșit sau expirat. Pe site generezi unul nou, e valabil 10 minute.")
    class TooManyAttemptsException : Exception("Prea multe coduri greșite. Încearcă din nou peste 15 minute.")
    class RevokedTokenException : Exception("Telefonul a fost deconectat de pe site. Conectează-l din nou cu un cod nou.")

    val isConfigured: Boolean get() = baseUrl.startsWith("https://") && anonKey.isNotBlank()

    /** Exchanges a fresh code from the site for a device token. */
    fun pair(code: String, deviceName: String): String {
        val body = JSONObject().put("p_code", code).put("p_device_name", deviceName)
        val result = rpc("pair_device", body).trim()
        // The RPC returns null for a wrong or expired code.
        if (result == "null" || result.isEmpty()) throw WrongCodeException()
        return result.trim('"')
    }

    /** Returns how many rows the server stored. Sends in chunks to stay under the RPC's 5000-row limit. */
    fun submit(token: String, rows: List<HourRow>, categoryOf: (String) -> String?): Int {
        var stored = 0
        val categories = HashMap<String, String?>()
        for (chunk in chunkByHour(rows)) {
            val payload = JSONArray()
            for (r in chunk) {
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
            val text = rpc("ingest_usage", JSONObject().put("p_token", token).put("p_rows", payload))
            stored += text.trim().toIntOrNull() ?: chunk.size
        }
        return stored
    }

    /** Disconnects this phone on the server; with [deleteData] also deletes the uploaded screen time. */
    fun unpair(token: String, deleteData: Boolean) {
        rpc("unpair_device", JSONObject().put("p_token", token).put("p_delete_data", deleteData))
    }

    private fun rpc(name: String, body: JSONObject): String {
        val conn = URL("${baseUrl.trimEnd('/')}/rest/v1/rpc/$name").openConnection() as HttpURLConnection
        try {
            conn.requestMethod = "POST"
            conn.connectTimeout = 15_000
            conn.readTimeout = 30_000
            conn.doOutput = true
            conn.setRequestProperty("apikey", anonKey)
            conn.setRequestProperty("Authorization", "Bearer $anonKey")
            conn.setRequestProperty("Content-Type", "application/json")
            conn.outputStream.use { it.write(body.toString().toByteArray()) }

            val status = conn.responseCode
            val text = (if (status in 200..299) conn.inputStream else conn.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            if (status in 200..299) return text
            // Postgres errcodes raised by the RPCs.
            if (text.contains("\"P0429\"")) throw TooManyAttemptsException()
            if (text.contains("\"28000\"")) throw RevokedTokenException()
            throw IOException("Serverul a răspuns $status: ${text.take(200)}")
        } finally {
            conn.disconnect()
        }
    }

    companion object {
        const val MAX_ROWS = 4000

        /**
         * Splits rows into uploads of at most [MAX_ROWS], never splitting one (day, hour): the server
         * replaces every hour it receives, so half an hour in one upload would be overwritten by the other.
         */
        fun chunkByHour(rows: List<HourRow>): List<List<HourRow>> {
            val chunks = mutableListOf<MutableList<HourRow>>()
            var current = mutableListOf<HourRow>()
            for (hour in rows.groupBy { it.day to it.hour }.values) {
                if (current.isNotEmpty() && current.size + hour.size > MAX_ROWS) {
                    chunks += current
                    current = mutableListOf()
                }
                current.addAll(hour)
            }
            if (current.isNotEmpty()) chunks += current
            return chunks
        }

        fun fromBuildConfig() = SupabaseApi(BuildConfig.SUPABASE_URL, BuildConfig.SUPABASE_ANON_KEY)
    }
}
