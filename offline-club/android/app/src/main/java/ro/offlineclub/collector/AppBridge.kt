package ro.offlineclub.collector

import android.content.Context
import android.net.Uri
import android.os.Build
import android.webkit.JavascriptInterface
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.atomic.AtomicBoolean

/**
 * `window.OutThereApp` for the site (contract: offline-club/web/lib/app/bridge.ts, OC68).
 * The site creates a pairing code with the signed-in user's session and hands it over with pair(code);
 * the app trades it for a device token that never leaves the phone (it is never returned to the page).
 *
 * JavascriptInterface methods run on a WebView background thread and are visible to every frame,
 * so each one first checks that the main frame is on the site's own host; off-site they do nothing.
 */
class AppBridge(private val host: Host) {

    /** What the bridge needs from WebActivity. Every method is called on the UI thread. */
    interface Host {
        val context: Context
        /** False once the activity is finishing or destroyed. */
        val alive: Boolean
        fun runOnUi(block: () -> Unit)
        fun evaluate(script: String)
        /** After pairing or unpairing: refresh the native bar; [justPaired] also offers the battery exemption. */
        fun pairingChanged(justPaired: Boolean)
        fun openUsageAccessSettings()
    }

    private val app: Context = host.context.applicationContext
    private val siteHost: String? = Uri.parse(BuildConfig.SITE_URL).host
    private val worker = Executors.newSingleThreadExecutor()
    private val pairing = AtomicBoolean(false)

    /** Last main-frame URL, set by WebActivity's WebViewClient (onPageStarted, doUpdateVisitedHistory, onPageFinished). */
    @Volatile
    var mainFrameUrl: String? = null

    /** Same rule as WebActivity.isSite: http(s) on the site's host. */
    fun onSite(): Boolean {
        val uri = mainFrameUrl?.let(Uri::parse) ?: return false
        return (uri.scheme == "https" || uri.scheme == "http") && uri.host.equals(siteHost, ignoreCase = true)
    }

    fun shutdown() = worker.shutdown()

    // --- the JavaScript interface ---

    @JavascriptInterface
    fun isPaired(): Boolean = onSite() && Prefs(app).token != null

    @JavascriptInterface
    fun hasUsageAccess(): Boolean = onSite() && UsageReader(app).hasUsageAccess()

    @JavascriptInterface
    fun version(): String = if (onSite()) BuildConfig.VERSION_NAME else ""

    @JavascriptInterface
    fun openUsageAccess() {
        if (!onSite()) return
        host.runOnUi { if (host.alive) host.openUsageAccessSettings() }
    }

    @JavascriptInterface
    fun pair(code: String?) {
        if (!onSite()) return
        val clean = code?.trim()?.uppercase().orEmpty()
        if (!Regex("^[A-Z0-9]{6}$").matches(clean)) {
            pairFailed("Codul are 6 caractere, litere și cifre.")
            return
        }
        if (Prefs(app).token != null) {
            dispatch(JSONObject().put("type", "paired"))
            return
        }
        val api = SupabaseApi.fromBuildConfig()
        if (!api.isConfigured) {
            pairFailed("Aplicația nu are adresa serverului (local.properties).")
            return
        }
        if (!pairing.compareAndSet(false, true)) return // a pair call is already running; its result reaches the page
        val deviceName = "${Build.MANUFACTURER} ${Build.MODEL}".trim()
        val started = runAsync {
            val error = try {
                val token = api.pair(clean, deviceName)
                // Start clean: the first upload after pairing sends the whole history again.
                Prefs(app).apply { disconnect(); this.token = token }
                Sync.schedule(app)
                null
            } catch (e: SupabaseApi.WrongCodeException) {
                e.message
            } catch (e: SupabaseApi.TooManyAttemptsException) {
                e.message
            } catch (e: IOException) {
                "Fără conexiune la server: ${e.message}"
            } catch (e: Exception) {
                "Eroare la conectare: ${e.message ?: "încearcă din nou"}"
            } finally {
                pairing.set(false)
            }
            if (error != null) {
                pairFailed(error)
            } else {
                dispatch(JSONObject().put("type", "paired"))
                host.runOnUi { if (host.alive) host.pairingChanged(justPaired = true) }
                // First upload right away, as the old pairing screen did (queued on the same worker).
                Sync.run(app)
            }
        }
        if (!started) pairing.set(false)
    }

    @JavascriptInterface
    fun unpair() {
        if (!onSite()) return
        runAsync {
            val token = Prefs(app).token
            // Forget it here first, like the old "Deconectează" (the uploaded data stays on the server).
            Sync.cancel(app)
            Prefs(app).disconnect()
            if (token != null) {
                try {
                    SupabaseApi.fromBuildConfig().unpair(token, deleteData = false)
                } catch (_: Exception) {
                    // No answer from the server: the phone is still disconnected here; the site can remove the device.
                }
            }
            dispatch(JSONObject().put("type", "unpaired"))
            host.runOnUi { if (host.alive) host.pairingChanged(justPaired = false) }
        }
    }

    // --- events to the page ---

    /** Sent by WebActivity in onResume, so the page can refresh after the user returns from Settings. */
    fun usageAccessChanged() {
        dispatch(JSONObject().put("type", "usage-access").put("granted", UsageReader(app).hasUsageAccess()))
    }

    /** Upload now if paired, usage access is on and the last upload is older than 15 minutes. */
    fun syncIfStale() {
        val prefs = Prefs(app)
        if (prefs.token == null || !UsageReader(app).hasUsageAccess()) return
        if (System.currentTimeMillis() - prefs.lastSyncMs <= 15 * 60_000L) return
        runAsync { Sync.run(app) }
    }

    private fun pairFailed(message: String?) {
        dispatch(JSONObject().put("type", "pair-failed").put("message", message ?: "Eroare la conectare."))
    }

    /** window.dispatchEvent(new CustomEvent("outthere-app", {detail})) on the UI thread, only on the site. */
    private fun dispatch(detail: JSONObject) {
        val script = "window.dispatchEvent(new CustomEvent('outthere-app',{detail:$detail}))"
        host.runOnUi {
            if (host.alive && onSite()) host.evaluate(script)
        }
    }

    /** False when the activity is tearing down (e.g. destroyed while the page called in). */
    private fun runAsync(block: () -> Unit): Boolean {
        if (worker.isShutdown) return false
        return try {
            worker.execute(block)
            true
        } catch (_: RejectedExecutionException) {
            false
        }
    }
}
