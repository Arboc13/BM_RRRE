package ro.offlineclub.collector

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.net.Uri
import android.provider.Settings
import android.text.InputFilter
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.time.LocalDate
import java.time.ZoneId
import java.util.concurrent.Executors

/**
 * The only screen: 1) usage access, 2) connect with the code from the site, 3) status.
 * Built in code, without layouts or AppCompat, to keep the app tiny.
 */
class MainActivity : Activity() {
    private val green = Color.parseColor("#15803D")
    private val muted = Color.parseColor("#78716C")
    private val worker = Executors.newSingleThreadExecutor()

    private lateinit var accessStatus: TextView
    private lateinit var accessButton: Button
    private lateinit var connectBox: LinearLayout
    private lateinit var connectedBox: LinearLayout
    private lateinit var codeInput: EditText
    private lateinit var connectedText: TextView
    private lateinit var statusText: TextView
    private lateinit var errorText: TextView
    private lateinit var batteryWarning: TextView
    /** The battery prompt is shown at most once per app launch, so a "Deny" is respected. */
    private var batteryAsked = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(24), dp(20), dp(32))
            setBackgroundColor(Color.parseColor("#FAFAF9"))
        }
        root.addView(text("Offline Club", 28f, bold = true))
        root.addView(text("Aplicația doar trimite pe site când și cât folosești aplicațiile, ca să-ți propunem activități la orele potrivite. Nu citește nimic din ele.", 14f, color = muted).withTop(6))

        // 1. Usage access
        accessStatus = text("", 14f)
        accessButton = button("Deschide setarea") { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }
        root.addView(card("1. Acces la datele de utilizare", accessStatus, accessButton))

        // 2. Connect
        codeInput = EditText(this).apply {
            hint = "ex. K7MX2P"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
            filters = arrayOf(InputFilter.LengthFilter(6), InputFilter.AllCaps())
            textSize = 22f
            typeface = Typeface.MONOSPACE
            letterSpacing = 0.3f
        }
        connectBox = column(
            text("Pe site, la Conectează telefonul, vezi un cod de 6 caractere.", 13f, color = muted),
            codeInput,
            button("Conectează") { connect() },
        )
        connectedText = text("", 14f)
        connectedBox = column(connectedText, secondaryButton("Deconectează") { disconnect() })
        root.addView(card("2. Conectează-te la contul tău", connectBox, connectedBox))

        // 3. Status
        statusText = text("", 14f)
        errorText = text("", 13f, color = Color.parseColor("#B91C1C"))
        batteryWarning = text("Optimizarea bateriei e pornită pentru Offline Club, așa că trimiterea se poate întârzia. Atinge aici ca s-o oprești.", 13f, color = Color.parseColor("#B45309")).apply {
            setOnClickListener { askBatteryExemption() }
        }
        root.addView(card("3. Stare", statusText, errorText, batteryWarning))
        root.addView(text("Pe server ajung doar numele aplicației, categoria, ziua, ora și minutele. Fără conținut, fără locație.", 12f, color = muted).withTop(16))

        setContentView(
            ScrollView(this).apply {
                setBackgroundColor(Color.parseColor("#FAFAF9"))
                addView(root)
                // Keep content clear of the status bar and the navigation bar.
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    setOnApplyWindowInsetsListener { v, insets ->
                        val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                        v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
                        insets
                    }
                }
            },
        )
        // After setContentView (the decor view must exist). Android 15+ draws edge-to-edge: dark status-bar icons on the light background.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(light, light)
        }
    }

    override fun onResume() {
        super.onResume()
        refresh()
        val prefs = Prefs(this)
        val access = UsageReader(this).hasUsageAccess()
        // Ask once usage access is done, so the two system screens don't pile up.
        if (access && !batteryExempt() && !batteryAsked) {
            batteryAsked = true
            askBatteryExemption()
        }
        // Opening the app also uploads, if the last upload is older than 15 minutes.
        if (access && prefs.code != null && System.currentTimeMillis() - prefs.lastSyncMs > 15 * 60_000L) syncNow()
    }

    private fun batteryExempt(): Boolean =
        getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)

    /** System pop-up "Let Offline Club always run in the background?"; falls back to the settings list. */
    private fun askBatteryExemption() {
        try {
            startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
        } catch (_: ActivityNotFoundException) {
            startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        }
    }

    override fun onDestroy() {
        worker.shutdown()
        super.onDestroy()
    }

    private fun connect() {
        val code = codeInput.text.toString().trim().uppercase()
        if (!Regex("^[A-Z0-9]{6}$").matches(code)) {
            errorText.text = "Codul are 6 caractere, litere și cifre."
            return
        }
        Prefs(this).code = code
        Sync.schedule(this)
        syncNow()
    }

    private fun disconnect() {
        Sync.cancel(this)
        Prefs(this).disconnect()
        refresh()
    }

    private fun syncNow() {
        statusText.text = "Se trimite…"
        errorText.text = ""
        worker.execute {
            val outcome = Sync.run(this)
            if (outcome is Sync.Outcome.Failed && outcome.message.contains("nu e valid")) Prefs(this).code = null
            runOnUiThread { refresh() }
        }
    }

    private fun refresh() {
        val reader = UsageReader(this)
        val prefs = Prefs(this)
        val access = reader.hasUsageAccess()
        accessStatus.text = if (access) "✓ Ai dat acces." else "Încă nu. Apasă butonul, caută Offline Club și pornește accesul."
        accessStatus.setTextColor(if (access) green else Color.BLACK)
        accessButton.visibility = if (access) View.GONE else View.VISIBLE

        val code = prefs.code
        connectBox.visibility = if (code == null) View.VISIBLE else View.GONE
        connectedBox.visibility = if (code == null) View.GONE else View.VISIBLE
        connectedText.text = "✓ Conectat cu codul $code"
        connectedText.setTextColor(green)
        errorText.text = prefs.lastError ?: ""

        val last = prefs.lastSyncMs
        val sent = if (last == 0L) "Încă nu s-a trimis nimic." else "Ultima trimitere: acum ${ago(last)} (${prefs.lastRows} rânduri)."
        val lastLine = if (code == null) sent else "$sent\nSe trimite singur, o dată pe oră."
        statusText.text = lastLine
        batteryWarning.visibility = if (access && !batteryExempt()) View.VISIBLE else View.GONE
        if (access) {
            worker.execute {
                val start = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
                val today = reader.hourlyRows(start, System.currentTimeMillis()).sumOf { it.minutes }
                runOnUiThread { statusText.text = "Azi: ${hm(today)} pe telefon.\n$lastLine" }
            }
        }
    }

    // --- small view helpers ---

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun text(s: String, size: Float, bold: Boolean = false, color: Int = Color.BLACK) = TextView(this).apply {
        text = s
        textSize = size
        setTextColor(color)
        if (bold) typeface = Typeface.DEFAULT_BOLD
    }

    private fun View.withTop(top: Int): View {
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(top) }
        return this
    }

    private fun button(label: String, onClick: () -> Unit) = Button(this).apply {
        text = label
        isAllCaps = false
        setTextColor(Color.WHITE)
        background = GradientDrawable().apply { cornerRadius = dp(24).toFloat(); setColor(green) }
        setOnClickListener { onClick() }
    }.also { it.withTop(10) }

    private fun secondaryButton(label: String, onClick: () -> Unit) = Button(this).apply {
        text = label
        isAllCaps = false
        setTextColor(Color.BLACK)
        background = GradientDrawable().apply { cornerRadius = dp(24).toFloat(); setStroke(dp(1), Color.parseColor("#D6D3D1")); setColor(Color.WHITE) }
        setOnClickListener { onClick() }
    }.also { it.withTop(8) }

    private fun column(vararg children: View) = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        children.forEach { addView(it) }
    }

    private fun card(title: String, vararg children: View): View = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.START
        setPadding(dp(16), dp(16), dp(16), dp(16))
        background = GradientDrawable().apply { cornerRadius = dp(16).toFloat(); setColor(Color.WHITE); setStroke(dp(1), Color.parseColor("#E7E5E4")) }
        addView(text(title, 16f, bold = true))
        children.forEach { addView(it.also { c -> if (c.layoutParams == null) c.withTop(8) }) }
    }.also { it.withTop(16) }

    private fun ago(ms: Long): String {
        val min = (System.currentTimeMillis() - ms) / 60_000
        return if (min < 60) "$min min" else "${min / 60} h"
    }

    private fun hm(minutes: Int) = if (minutes < 60) "$minutes min" else "${minutes / 60} h ${minutes % 60} min"
}
