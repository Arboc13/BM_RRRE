package ro.offlineclub.collector

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.os.PowerManager
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import android.window.OnBackInvokedDispatcher

/**
 * The only screen: the live OutThere site in a WebView, so the app has every feature of the site.
 * The site pairs the phone itself through `window.OutThereApp` (AppBridge, OC68); when the phone is paired
 * but usage access is missing, a native bar under the page opens that setting.
 * Built in code, without layouts or AppCompat.
 */
class WebActivity : Activity(), AppBridge.Host {
    private val ink = Color.parseColor("#1E3D30")
    private val body = Color.parseColor("#5C5848")
    private val ground = Color.parseColor("#FCF6E6")
    private val mint = Color.parseColor("#BFE8D2")
    private val home: String = BuildConfig.SITE_URL
    private val siteHost: String? = Uri.parse(home).host

    private lateinit var webView: WebView
    private lateinit var progress: ProgressBar
    private lateinit var offline: View
    private lateinit var usageBar: View
    private lateinit var bridge: AppBridge

    /** Set when the main frame fails, so onPageFinished doesn't reveal the WebView's own error page. */
    private var failed = false

    @SuppressLint("SetJavaScriptEnabled") // The site is a Next.js app; it needs JavaScript.
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        bridge = AppBridge(this)

        webView = WebView(this).apply {
            setBackgroundColor(ground) // cream while the page loads, no white flash
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true // the Supabase session lives in localStorage
            settings.setSupportMultipleWindows(true) // target=_blank and window.open go through onCreateWindow
            webViewClient = SiteClient()
            webChromeClient = ChromeClient()
            // Every bridge method checks that the main frame is on the site's host before doing anything.
            addJavascriptInterface(bridge, "OutThereApp")
        }
        CookieManager.getInstance().setAcceptCookie(true)

        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progressTintList = ColorStateList.valueOf(ink)
            progressBackgroundTintList = ColorStateList.valueOf(ground)
        }
        offline = offlineScreen().apply { visibility = View.GONE }
        usageBar = usageAccessBar().apply { visibility = View.GONE }

        // The bar sits under the page rather than over it, so it never hides the site's own buttons.
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(webView, LinearLayout.LayoutParams(-1, 0, 1f))
            addView(usageBar, LinearLayout.LayoutParams(-1, -2))
        }
        val root = FrameLayout(this).apply {
            setBackgroundColor(ground)
            addView(column, FrameLayout.LayoutParams(-1, -1))
            addView(offline, FrameLayout.LayoutParams(-1, -1))
            addView(progress, FrameLayout.LayoutParams(-1, dp(3), Gravity.TOP))
            // Keep the page clear of the status bar, the navigation bar and the keyboard.
            // Android 15+ draws edge-to-edge and no longer resizes for the keyboard (adjustResize is ignored).
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                setOnApplyWindowInsetsListener { v, insets ->
                    val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                    val ime = insets.getInsets(WindowInsets.Type.ime())
                    v.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
                    insets
                }
            }
        }
        setContentView(root)
        // After setContentView (the decor view must exist): dark system-bar icons on the cream background.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(light, light)
        }

        // Back walks the site's history first, then leaves the app. API 33+ only delivers back through the dispatcher.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { goBack() }
        }

        // Rotation is handled in the manifest (configChanges); this only covers the process being killed in the background.
        if (savedInstanceState == null || webView.restoreState(savedInstanceState) == null) webView.loadUrl(home)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        updateUsageBar()
        // Back from Settings (usage access) or from the background: let the page refresh.
        bridge.usageAccessChanged()
        // Opening the app also uploads, if the last upload is older than 15 minutes (as the old pairing screen did).
        bridge.syncIfStale()
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush() // persist cookies even if the app is killed next
    }

    override fun onDestroy() {
        bridge.shutdown()
        webView.destroy()
        super.onDestroy()
    }

    // Only reached below API 33 (no AndroidX activity library here); API 33+ uses the callback registered in onCreate.
    @SuppressLint("GestureBackNavigation")
    @Deprecated("Only used below API 33; newer versions go through OnBackInvokedDispatcher.")
    override fun onBackPressed() = goBack()

    private fun goBack() {
        if (webView.canGoBack()) webView.goBack() else finish()
    }

    // --- navigation ---

    private fun isSite(uri: Uri) = (uri.scheme == "https" || uri.scheme == "http") && uri.host.equals(siteHost, ignoreCase = true)

    /** True when the WebView must not load [uri] itself because another app takes it. */
    private fun routeAway(uri: Uri): Boolean = when {
        isSite(uri) -> false
        uri.scheme in setOf("about", "data", "blob", "javascript") -> false
        else -> { openExternal(uri); true }
    }

    /** The usage-access bar shows while the phone is paired but Android usage access is off (never on the offline screen). */
    private fun updateUsageBar() {
        val show = !failed && Prefs(this).token != null && !UsageReader(this).hasUsageAccess()
        usageBar.visibility = if (show) View.VISIBLE else View.GONE
    }

    /** Maps, WhatsApp, mail, phone and any other site open in their own app (or the browser). */
    private fun openExternal(uri: Uri) {
        try {
            if (uri.scheme == "intent") {
                val intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME).apply {
                    addCategory(Intent.CATEGORY_BROWSABLE)
                    component = null
                    selector = null
                }
                try {
                    startActivity(intent)
                } catch (e: ActivityNotFoundException) {
                    val fallback = intent.getStringExtra("browser_fallback_url") ?: throw e
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(fallback)))
                }
            } else {
                startActivity(Intent(Intent.ACTION_VIEW, uri))
            }
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, "Nicio aplicație de pe telefon nu poate deschide linkul.", Toast.LENGTH_SHORT).show()
        } catch (_: java.net.URISyntaxException) {
            Toast.makeText(this, "Linkul nu poate fi deschis.", Toast.LENGTH_SHORT).show()
        }
    }

    private inner class SiteClient : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
            request.isForMainFrame && routeAway(request.url)

        // Next.js links use history.pushState, which never reaches shouldOverrideUrlLoading, but does reach this.
        // The bridge answers only while this URL is on the site's host.
        override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
            bridge.mainFrameUrl = url
        }

        override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
            bridge.mainFrameUrl = url
            failed = false
        }

        override fun onPageFinished(view: WebView, url: String?) {
            bridge.mainFrameUrl = url
            if (!failed) showOffline(false)
            updateUsageBar()
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (!request.isForMainFrame) return
            failed = true
            showOffline(true)
            usageBar.visibility = View.GONE
        }
    }

    private inner class ChromeClient : WebChromeClient() {
        override fun onProgressChanged(view: WebView, newProgress: Int) {
            progress.progress = newProgress
            progress.visibility = if (newProgress < 100) View.VISIBLE else View.GONE
        }

        // target=_blank / window.open: a throwaway WebView catches the first URL and we route it like any link.
        override fun onCreateWindow(view: WebView, isDialog: Boolean, isUserGesture: Boolean, resultMsg: Message): Boolean {
            val popup = WebView(this@WebActivity)
            popup.webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(v: WebView, request: WebResourceRequest): Boolean {
                    if (!routeAway(request.url)) webView.loadUrl(request.url.toString())
                    v.post { v.destroy() }
                    return true
                }
            }
            (resultMsg.obj as WebView.WebViewTransport).webView = popup
            resultMsg.sendToTarget()
            return true
        }
    }

    // --- bridge host (AppBridge.Host) ---

    override val context: Context get() = this
    override val alive: Boolean get() = !isFinishing && !isDestroyed
    override fun runOnUi(block: () -> Unit) = runOnUiThread(block)
    override fun evaluate(script: String) = webView.evaluateJavascript(script, null)
    override fun openUsageAccessSettings() = openUsageAccess()

    override fun pairingChanged(justPaired: Boolean) {
        updateUsageBar()
        if (justPaired) askBatteryExemptionOnce()
    }

    private fun openUsageAccess() {
        try {
            startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, "Setarea nu poate fi deschisă pe acest telefon.", Toast.LENGTH_SHORT).show()
        }
    }

    /** After the first pairing: the system prompt to leave battery optimization, asked only once ever. */
    private fun askBatteryExemptionOnce() {
        if (getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)) return
        val ui = getSharedPreferences("app_ui", Context.MODE_PRIVATE)
        if (ui.getBoolean("battery_asked", false)) return
        ui.edit().putBoolean("battery_asked", true).apply()
        askBatteryExemption()
    }

    /** System pop-up "Let OutThere always run in the background?"; falls back to the settings list. */
    private fun askBatteryExemption() {
        try {
            startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
        } catch (_: ActivityNotFoundException) {
            startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        }
    }

    // --- usage-access bar ---

    /** Mint card under the page: paired, but Android doesn't let the app read screen time yet. */
    private fun usageAccessBar(): View = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        background = GradientDrawable().apply { setColor(mint); cornerRadius = dp(24).toFloat() }
        setPadding(dp(18), dp(16), dp(18), dp(16))
        addView(label("Permite accesul la timpul de ecran, ca să-ți arătăm obiceiurile", 15f, ink, resources.getFont(R.font.inter_bold)))
        addView(
            pill("Deschide setarea") { openUsageAccess() },
            LinearLayout.LayoutParams(-1, dp(52)).apply { topMargin = dp(12) },
        )
    }.let { card ->
        // Cream margin around the card so it reads as a card, not a stripe.
        FrameLayout(this).apply {
            setBackgroundColor(ground)
            setPadding(dp(12), dp(8), dp(12), dp(12))
            addView(card)
        }
    }

    // --- offline screen ---

    private fun showOffline(show: Boolean) {
        offline.visibility = if (show) View.VISIBLE else View.GONE
        webView.visibility = if (show) View.INVISIBLE else View.VISIBLE
    }

    private fun offlineScreen(): View = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setBackgroundColor(ground)
        setPadding(dp(32), dp(32), dp(32), dp(32))
        addView(label("Nu ești online", 28f, ink, resources.getFont(R.font.inter_extrabold)))
        addView(label("Verifică internetul și încearcă din nou.", 15f, body, resources.getFont(R.font.inter_regular)), wrap(top = 10))
        // The offline screen stays up until a load succeeds (onPageFinished without an error).
        addView(
            pill("Încearcă din nou") { if (webView.url.isNullOrEmpty()) webView.loadUrl(home) else webView.reload() },
            wrap(top = 24),
        )
    }

    /** Dark-green pill button (the OutThere brand). */
    private fun pill(s: String, onClick: () -> Unit) = Button(this).apply {
        text = s
        isAllCaps = false
        textSize = 15f
        typeface = resources.getFont(R.font.inter_bold)
        setTextColor(ground)
        stateListAnimator = null
        background = GradientDrawable().apply { setColor(ink); cornerRadius = dp(999).toFloat() }
        setPadding(dp(28), dp(14), dp(28), dp(14))
        setOnClickListener { onClick() }
    }

    private fun label(s: String, size: Float, color: Int, face: Typeface) = TextView(this).apply {
        text = s
        textSize = size
        typeface = face
        gravity = Gravity.CENTER
        setTextColor(color)
    }

    private fun wrap(top: Int) = LinearLayout.LayoutParams(-2, -2).apply { topMargin = dp(top) }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
}
