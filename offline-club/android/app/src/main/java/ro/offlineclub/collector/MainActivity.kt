package ro.offlineclub.collector

import android.app.Activity
import android.app.Dialog
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.text.Editable
import android.text.InputFilter
import android.text.InputType
import android.text.TextWatcher
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.io.IOException
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.util.concurrent.Executors

/**
 * The only screen. Not connected: three steps (usage access, code from the site, automatic upload).
 * Connected: today's minutes per hour, the last upload, warnings, disconnect.
 * Built in code, without layouts or AppCompat, to keep the app tiny. Look: the site's /demo3 (OC37).
 */
class MainActivity : Activity() {
    private val ink = Color.parseColor("#1C1917")
    private val body = Color.parseColor("#57534E")
    private val muted = Color.parseColor("#78716C")
    private val line = Color.parseColor("#E7E5E4")
    private val lineStrong = Color.parseColor("#D6D3D1")
    private val ground = Color.parseColor("#FAFAF9")
    private val green = Color.parseColor("#15803D")
    private val greenSoft = Color.parseColor("#F0FDF4")
    private val greenLine = Color.parseColor("#BBF7D0")
    private val red = Color.parseColor("#B91C1C")
    private val worker = Executors.newSingleThreadExecutor()

    private val medium: Typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    private val bold: Typeface = Typeface.create("sans-serif", Typeface.BOLD)

    private lateinit var stepPill: TextView
    private lateinit var progress: List<View>
    private lateinit var noticeBox: TextView
    private lateinit var errorBox: TextView

    private lateinit var setupBox: LinearLayout
    private lateinit var step1Done: View
    private lateinit var step1Active: View
    private lateinit var codeInput: EditText
    private lateinit var codeBoxes: List<TextView>
    private lateinit var connectButton: Button

    private lateinit var connectedBox: LinearLayout
    private lateinit var todayValue: TextView
    private lateinit var todayUnit: TextView
    private lateinit var todayPeak: TextView
    private lateinit var chart: HourChart
    private lateinit var syncTitle: TextView
    private lateinit var syncSub: TextView
    private lateinit var accessBanner: View
    private lateinit var batteryBanner: View

    /** The battery prompt is shown at most once per app launch, so a "Deny" is respected. */
    private var batteryAsked = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(28), dp(20), dp(24))
        }
        root.addView(header())
        noticeBox = label("", 13f, Color.parseColor("#14532D")).apply {
            background = rounded(greenSoft, 14, greenLine)
            setPadding(dp(14), dp(12), dp(14), dp(12))
            visibility = View.GONE
        }
        errorBox = label("", 13f, Color.parseColor("#991B1B")).apply {
            background = rounded(Color.parseColor("#FEF2F2"), 14, Color.parseColor("#FECACA"))
            setPadding(dp(14), dp(12), dp(14), dp(12))
            visibility = View.GONE
        }
        root.addView(noticeBox, lp(top = 16))
        root.addView(errorBox, lp(top = 16))
        setupBox = setupScreen()
        connectedBox = connectedScreen()
        root.addView(setupBox, lp(top = 4))
        root.addView(connectedBox, lp(top = 4))
        batteryBanner = banner(R.drawable.ic_battery, "Optimizarea bateriei poate întârzia trimiterea.", "Atinge ca s-o oprești.") { askBatteryExemption() }
        root.addView(batteryBanner, lp(top = 16))
        root.addView(privacyNote(), lp(top = 24))

        // A soft green circle behind the top right corner, as on the site.
        val page = FrameLayout(this).apply {
            setBackgroundColor(ground)
            addView(View(this@MainActivity).apply {
                background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(Color.parseColor("#DCFCE7")) }
                alpha = 0.7f
                translationX = dp(110).toFloat()
                translationY = -dp(120).toFloat()
            }, FrameLayout.LayoutParams(dp(300), dp(300), Gravity.TOP or Gravity.END))
            addView(root, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT))
        }

        setContentView(
            ScrollView(this).apply {
                setBackgroundColor(ground)
                isFillViewport = true
                addView(page)
                // Keep content clear of the status bar, the navigation bar and the keyboard.
                // Android 15+ draws edge-to-edge and no longer resizes for the keyboard (adjustResize is ignored).
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    setOnApplyWindowInsetsListener { v, insets ->
                        val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                        val ime = insets.getInsets(WindowInsets.Type.ime())
                        v.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
                        if (ime.bottom > 0) v.post { revealFocused(v as ScrollView) }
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

    // --- screens ---

    private fun header(): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        addView(ImageView(this@MainActivity).apply { setImageResource(R.drawable.ic_launcher) }, LinearLayout.LayoutParams(dp(32), dp(32)))
        addView(label("Offline Club", 17f, ink, bold), LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(10) })
        stepPill = label("", 12f, Color.parseColor("#166534"), medium).apply {
            background = rounded(greenSoft, 99, greenLine)
            setPadding(dp(10), dp(5), dp(10), dp(5))
            compoundDrawablePadding = dp(6)
        }
        addView(stepPill)
    }

    private fun setupScreen(): LinearLayout = column().apply {
        addView(label("Leagă telefonul de contul tău", 28f, ink, bold).apply { letterSpacing = -0.02f; setLineSpacing(0f, 1.05f) }, lp(top = 16))
        addView(label("Trimitem pe site doar când și cât folosești aplicațiile, ca să-ți propunem activități la orele potrivite.", 14f, body).apply { setLineSpacing(0f, 1.25f) }, lp(top = 8))

        val bar = LinearLayout(this@MainActivity).apply { orientation = LinearLayout.HORIZONTAL }
        progress = List(3) { i ->
            View(this@MainActivity).also { bar.addView(it, LinearLayout.LayoutParams(0, dp(5), 1f).apply { if (i > 0) marginStart = dp(6) }) }
        }
        addView(bar, lp(top = 16))

        // 1. Usage access: a done row, or an active card with the button.
        step1Done = stepRow(doneBadge(), "Acces la datele de utilizare", "Gata", green, dashed = false)
        step1Active = activeCard(numberBadge(1, active = true), "Acces la datele de utilizare").apply {
            addView(label("Apasă butonul, caută Offline Club în listă și pornește accesul.", 13f, body).apply { setLineSpacing(0f, 1.25f) }, lp(top = 14))
            addView(primaryButton("Deschide setarea") { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }, lp(h = dp(50), top = 14))
        }
        addView(step1Done, lp(top = 16))
        addView(step1Active, lp(top = 16))

        // 2. The code from the site, in six boxes over one hidden field.
        addView(activeCard(numberBadge(2, active = true), "Introdu codul de pe site").apply {
            addView(label("Pe site, la Telefon, apasă „Generează cod”. Codul e valabil 10 minute.", 13f, body).apply { setLineSpacing(0f, 1.25f) }, lp(top = 14))
            addView(label("Cod de conectare", 12f, body, medium), lp(top = 14))
            addView(codeField(), lp(h = dp(52), top = 6))
            connectButton = primaryButton("Conectează") { connect() }
            addView(connectButton, lp(h = dp(50), top = 14))
        }, lp(top = 16))

        // 3. Upload: nothing to do, it starts by itself.
        addView(stepRow(numberBadge(3, active = false), "Trimitere automată", "Pornește singură după conectare", muted, dashed = true), lp(top = 16))
    }

    private fun connectedScreen(): LinearLayout = column().apply {
        // Today: total, busiest two hours, minutes per hour.
        val hero = column().apply {
            background = rounded(Color.WHITE, 24, line)
            elevation = dp(2).toFloat()
            setPadding(dp(20), dp(20), dp(20), dp(16))
            addView(label("Azi pe telefon", 13f, body, medium))
            todayValue = label("–", 48f, ink, bold).apply { letterSpacing = -0.03f; includeFontPadding = false }
            todayUnit = label("min", 18f, body, medium)
            addView(LinearLayout(this@MainActivity).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.BOTTOM
                addView(todayValue)
                addView(todayUnit, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { marginStart = dp(6); bottomMargin = dp(6) })
            }, lp(top = 4))
            todayPeak = label("", 13f, body)
            addView(todayPeak, lp(top = 4))
            chart = HourChart(this@MainActivity)
            addView(chart, lp(h = dp(72), top = 14))
            addView(LinearLayout(this@MainActivity).apply {
                orientation = LinearLayout.HORIZONTAL
                listOf("00", "06", "12", "18", "23").forEachIndexed { i, h ->
                    if (i > 0) addView(View(this@MainActivity), LinearLayout.LayoutParams(0, 1, 1f))
                    addView(label(h, 11f, muted))
                }
            }, lp(top = 6))
        }
        addView(hero, lp(top = 16))

        // Last upload and this phone.
        syncTitle = label("", 15f, ink, medium)
        syncSub = label("", 13f, body)
        val device = "${Build.MANUFACTURER.replaceFirstChar { it.uppercase() }} ${Build.MODEL}".trim()
        addView(column().apply {
            background = rounded(Color.WHITE, 20, line)
            setPadding(dp(16), dp(6), dp(16), dp(6))
            addView(infoRow(R.drawable.ic_sync, green, greenSoft, syncTitle, syncSub))
            addView(View(this@MainActivity).apply { setBackgroundColor(Color.parseColor("#F5F5F4")) }, lp(h = dp(1)))
            addView(infoRow(R.drawable.ic_phone, body, Color.parseColor("#F5F5F4"), label(device, 15f, ink, medium), label("Legat de contul tău", 13f, body)))
        }, lp(top = 16))

        accessBanner = banner(R.drawable.ic_info, "Accesul la datele de utilizare e oprit.", "Atinge ca să-l pornești din nou.") {
            startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
        }
        addView(accessBanner, lp(top = 16))
        addView(secondaryButton("Deconectează telefonul") { askDisconnect() }, lp(h = dp(48), top = 24))
    }

    // --- behaviour (unchanged from OC3/OC7, only the views it writes to are new) ---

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
        if (access && prefs.token != null && System.currentTimeMillis() - prefs.lastSyncMs > 15 * 60_000L) syncNow()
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
            showError("Codul are 6 caractere, litere și cifre.")
            return
        }
        val api = SupabaseApi.fromBuildConfig()
        if (!api.isConfigured) {
            showError("Aplicația nu are adresa serverului (local.properties).")
            return
        }
        connectButton.isEnabled = false
        connectButton.text = "Se conectează…"
        showError(null)
        getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(codeInput.windowToken, 0)
        val deviceName = "${Build.MANUFACTURER} ${Build.MODEL}".trim()
        worker.execute {
            val error = try {
                val token = api.pair(code, deviceName)
                // Start clean: the first upload after pairing sends the whole history again.
                Prefs(this).apply { disconnect(); this.token = token }
                null
            } catch (e: SupabaseApi.WrongCodeException) {
                e.message
            } catch (e: SupabaseApi.TooManyAttemptsException) {
                e.message
            } catch (e: IOException) {
                "Fără conexiune la server: ${e.message}"
            }
            runOnUiThread {
                connectButton.isEnabled = true
                connectButton.text = "Conectează"
                if (error != null) {
                    showError(error)
                } else {
                    codeInput.setText("")
                    Sync.schedule(this)
                    refresh()
                    syncNow()
                }
            }
        }
    }

    /** Bottom sheet with the same three choices the old AlertDialog had. */
    private fun askDisconnect() {
        val dialog = Dialog(this)
        val sheet = column().apply {
            background = GradientDrawable().apply {
                setColor(Color.WHITE)
                val r = dp(28).toFloat()
                cornerRadii = floatArrayOf(r, r, r, r, 0f, 0f, 0f, 0f)
            }
            setPadding(dp(20), dp(12), dp(20), dp(28))
            addView(View(this@MainActivity).apply { background = rounded(lineStrong, 99) }, LinearLayout.LayoutParams(dp(40), dp(4)).apply { gravity = Gravity.CENTER_HORIZONTAL })
            addView(FrameLayout(this@MainActivity).apply {
                background = rounded(Color.parseColor("#FEF2F2"), 16)
                addView(icon(R.drawable.ic_unlink, red), FrameLayout.LayoutParams(dp(22), dp(22), Gravity.CENTER))
            }, LinearLayout.LayoutParams(dp(48), dp(48)).apply { topMargin = dp(20) })
            addView(label("Deconectezi telefonul?", 22f, ink, bold).apply { letterSpacing = -0.02f }, lp(top = 12))
            addView(label("Telefonul nu mai trimite date. Poți șterge și ce a trimis până acum de pe server.", 14f, body).apply { setLineSpacing(0f, 1.25f) }, lp(top = 8))
            addView(button("Deconectează", Color.WHITE, ripple(rounded(ink, 99), 0x33FFFFFF)) { dialog.dismiss(); disconnect(deleteData = false) }, lp(h = dp(50), top = 20))
            addView(button("Deconectează și șterge datele", red, ripple(rounded(Color.WHITE, 99, Color.parseColor("#FECACA"), 2), 0x22B91C1C)) { dialog.dismiss(); disconnect(deleteData = true) }, lp(h = dp(50), top = 12))
            addView(button("Anulează", body, ripple(ColorDrawable(Color.TRANSPARENT), 0x22000000)) { dialog.dismiss() }, lp(h = dp(44), top = 12))
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                setOnApplyWindowInsetsListener { v, insets ->
                    v.setPadding(dp(20), dp(12), dp(20), dp(28) + insets.getInsets(WindowInsets.Type.navigationBars()).bottom)
                    insets
                }
            }
        }
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE)
        dialog.setContentView(sheet)
        dialog.window?.apply {
            setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
            setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            setGravity(Gravity.BOTTOM)
            setDimAmount(0.45f)
            setWindowAnimations(android.R.style.Animation_InputMethod)
        }
        dialog.show()
    }

    private fun disconnect(deleteData: Boolean) {
        val token = Prefs(this).token
        // Deleting server data needs the token, so keep it until the server confirms.
        if (token == null || !deleteData) clearLocal()
        if (token == null) return
        worker.execute {
            val error = try {
                SupabaseApi.fromBuildConfig().unpair(token, deleteData)
                null
            } catch (e: Exception) {
                e.message ?: "fără răspuns"
            }
            runOnUiThread {
                if (deleteData && error == null) clearLocal()
                when {
                    error == null -> showNotice(if (deleteData) "Deconectat. Datele de pe server au fost șterse." else "Deconectat.")
                    deleteData -> showError("Datele de pe server nu au fost șterse ($error). Telefonul a rămas conectat, încearcă din nou.")
                    else -> showError("Telefonul s-a deconectat aici, dar serverul nu a confirmat ($error). Îl poți deconecta și de pe site.")
                }
            }
        }
    }

    private fun clearLocal() {
        Sync.cancel(this)
        Prefs(this).disconnect()
        refresh()
    }

    private fun syncNow() {
        syncTitle.text = "Se trimite…"
        showError(null)
        worker.execute {
            Sync.run(this)
            runOnUiThread { refresh() }
        }
    }

    private fun refresh() {
        val reader = UsageReader(this)
        val prefs = Prefs(this)
        val access = reader.hasUsageAccess()
        val connected = prefs.token != null

        setupBox.visibility = if (connected) View.GONE else View.VISIBLE
        connectedBox.visibility = if (connected) View.VISIBLE else View.GONE
        if (connected) {
            stepPill.text = "Conectat"
            val dot = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(Color.parseColor("#16A34A")); setBounds(0, 0, dp(7), dp(7)) }
            stepPill.setCompoundDrawablesRelative(dot, null, null, null)
        } else {
            stepPill.text = "Pasul ${if (access) 2 else 1} din 3"
            stepPill.setCompoundDrawablesRelative(null, null, null, null)
        }
        progress.forEachIndexed { i, v -> v.background = rounded(if (i == 0 || (i == 1 && access)) green else line, 99) }
        step1Done.visibility = if (access) View.VISIBLE else View.GONE
        step1Active.visibility = if (access) View.GONE else View.VISIBLE
        noticeBox.visibility = View.GONE
        showError(prefs.lastError)

        val last = prefs.lastSyncMs
        syncTitle.text = if (last == 0L) "Încă nu s-a trimis nimic" else "Ultima trimitere: acum ${ago(last)}"
        syncSub.text = if (last == 0L) "Se trimite singur, o dată pe oră" else "${prefs.lastRows} rânduri · se trimite singur o dată pe oră"
        accessBanner.visibility = if (connected && !access) View.VISIBLE else View.GONE
        batteryBanner.visibility = if (access && !batteryExempt()) View.VISIBLE else View.GONE

        if (!access) {
            todayValue.text = "–"
            todayPeak.text = "Pornește accesul la date ca să vezi timpul de azi."
            chart.set(IntArray(24), LocalTime.now().hour)
            return
        }
        worker.execute {
            val start = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
            val perHour = IntArray(24)
            reader.hourlyRows(start, System.currentTimeMillis()).forEach { if (it.hour in 0..23) perHour[it.hour] += it.minutes }
            runOnUiThread { showToday(perHour) }
        }
    }

    private fun showToday(perHour: IntArray) {
        val total = perHour.sum()
        todayValue.text = if (total < 60) "$total" else "${total / 60} h ${total % 60}"
        val peak = (0..22).maxByOrNull { perHour[it] + perHour[it + 1] } ?: 0
        todayPeak.text = if (total == 0) "Încă nimic azi." else "Cel mai mult între %02d:00 și %02d:00".format(peak, peak + 2)
        chart.set(perHour, LocalTime.now().hour, if (total == 0) -1 else peak)
    }

    private fun showError(message: String?) {
        errorBox.text = message ?: ""
        errorBox.visibility = if (message.isNullOrEmpty()) View.GONE else View.VISIBLE
    }

    private fun showNotice(message: String) {
        noticeBox.text = message
        noticeBox.visibility = View.VISIBLE
    }

    /** Scrolls so the focused field and the button under it (about 120 dp) sit above the keyboard. */
    private fun revealFocused(scroll: ScrollView) {
        val focused = scroll.findFocus() ?: return
        val r = android.graphics.Rect(0, 0, focused.width, focused.height)
        scroll.offsetDescendantRectToMyCoords(focused, r)
        val visibleBottom = scroll.scrollY + scroll.height - scroll.paddingBottom
        val wanted = r.bottom + dp(120)
        if (wanted > visibleBottom) scroll.smoothScrollBy(0, wanted - visibleBottom)
    }

    // --- pieces ---

    private fun codeField(): View {
        val boxes = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        codeBoxes = List(6) { i ->
            label("", 22f, ink, Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)).apply { gravity = Gravity.CENTER }
                .also { boxes.addView(it, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f).apply { if (i > 0) marginStart = dp(8) }) }
        }
        codeInput = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
            filters = arrayOf(InputFilter.LengthFilter(6), InputFilter.AllCaps())
            contentDescription = "Cod de conectare, 6 caractere"
            background = null
            isCursorVisible = false
            setTextColor(Color.TRANSPARENT)
            alpha = 0f
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
                override fun afterTextChanged(s: Editable?) = renderCode()
            })
            setOnFocusChangeListener { _, _ -> renderCode() }
        }
        renderCode()
        return FrameLayout(this).apply {
            addView(boxes, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
            addView(codeInput, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        }
    }

    private fun renderCode() {
        if (!::codeInput.isInitialized) return
        val code = codeInput.text.toString()
        val current = if (codeInput.hasFocus()) minOf(code.length, 5) else -1
        codeBoxes.forEachIndexed { i, box ->
            box.text = code.getOrNull(i)?.toString() ?: ""
            box.background = when {
                i == current -> rounded(Color.WHITE, 12, green, 2)
                i < code.length -> rounded(ground, 12, lineStrong)
                else -> rounded(ground, 12, line)
            }
        }
    }

    private fun stepRow(badge: View, title: String, sub: String, subColor: Int, dashed: Boolean): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        background = GradientDrawable().apply {
            cornerRadius = dp(16).toFloat()
            setColor(Color.WHITE)
            if (dashed) setStroke(dp(1), lineStrong, dp(5).toFloat(), dp(4).toFloat()) else setStroke(dp(1), line)
        }
        setPadding(dp(16), dp(14), dp(16), dp(14))
        addView(badge, LinearLayout.LayoutParams(dp(32), dp(32)))
        addView(column().apply {
            addView(label(title, 15f, if (dashed) body else ink, medium))
            addView(label(sub, 13f, subColor, if (dashed) Typeface.DEFAULT else medium))
        }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(12) })
    }

    private fun activeCard(badge: View, title: String): LinearLayout = column().apply {
        background = rounded(Color.WHITE, 20, green, 2)
        elevation = dp(3).toFloat()
        setPadding(dp(16), dp(18), dp(16), dp(18))
        addView(LinearLayout(this@MainActivity).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            addView(badge, LinearLayout.LayoutParams(dp(32), dp(32)))
            addView(label(title, 15f, ink, medium), LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(12) })
        })
    }

    private fun doneBadge(): View = FrameLayout(this).apply {
        background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(green) }
        addView(icon(R.drawable.ic_check, Color.WHITE), FrameLayout.LayoutParams(dp(16), dp(16), Gravity.CENTER))
    }

    private fun numberBadge(n: Int, active: Boolean): View = label("$n", 14f, if (active) green else muted, bold).apply {
        gravity = Gravity.CENTER
        background = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(if (active) greenSoft else Color.parseColor("#F5F5F4"))
            if (active) setStroke(dp(2), green)
        }
    }

    private fun infoRow(iconRes: Int, tint: Int, tileColor: Int, title: TextView, sub: TextView): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(0, dp(12), 0, dp(12))
        addView(FrameLayout(this@MainActivity).apply {
            background = rounded(tileColor, 12)
            addView(icon(iconRes, tint), FrameLayout.LayoutParams(dp(18), dp(18), Gravity.CENTER))
        }, LinearLayout.LayoutParams(dp(36), dp(36)))
        addView(column().apply { addView(title); addView(sub) }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(12) })
    }

    /** Amber, tappable warning: icon, bold first sentence, the action, a chevron. */
    private fun banner(iconRes: Int, title: String, action: String, onClick: () -> Unit): View = LinearLayout(this).apply {
        val amber = Color.parseColor("#B45309")
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        background = ripple(rounded(Color.parseColor("#FFFBEB"), 16, Color.parseColor("#FDE68A")), 0x22B45309)
        setPadding(dp(14), dp(12), dp(14), dp(12))
        isClickable = true
        isFocusable = true
        setOnClickListener { onClick() }
        addView(icon(iconRes, amber), LinearLayout.LayoutParams(dp(20), dp(20)))
        addView(column().apply {
            addView(label(title, 13f, Color.parseColor("#92400E"), medium))
            addView(label(action, 13f, Color.parseColor("#92400E")))
        }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(12); marginEnd = dp(8) })
        addView(icon(R.drawable.ic_chevron, amber), LinearLayout.LayoutParams(dp(16), dp(16)))
    }

    private fun privacyNote(): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        addView(icon(R.drawable.ic_lock, muted), LinearLayout.LayoutParams(dp(16), dp(16)).apply { topMargin = dp(2) })
        addView(
            label("Pleacă doar numele aplicației, categoria, ziua, ora și minutele. Fără conținut, fără locație.", 12f, body).apply { setLineSpacing(0f, 1.25f) },
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(10) },
        )
    }

    /** Minutes per hour of today: done hours light green, the busiest two dark green, later hours grey. */
    private inner class HourChart(context: Context) : View(context) {
        private var minutes = IntArray(24)
        private var now = 0
        private var peak = -1
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val rect = RectF()

        fun set(perHour: IntArray, currentHour: Int, busiest: Int = -1) {
            minutes = perHour
            now = currentHour
            peak = busiest
            contentDescription = "Minute pe telefon, pe ore, azi"
            invalidate()
        }

        override fun onDraw(canvas: Canvas) {
            val gap = dp(3).toFloat()
            val w = (width - gap * 23) / 24
            val radius = dp(3).toFloat()
            for (h in 0 until 24) {
                val barH = maxOf(dp(3).toFloat(), height * minOf(minutes[h], 60) / 60f)
                val x = h * (w + gap)
                rect.set(x, height - barH, x + w, height.toFloat())
                paint.color = when {
                    h > now -> Color.parseColor("#F5F5F4")
                    peak >= 0 && (h == peak || h == peak + 1) -> green
                    else -> greenLine
                }
                canvas.drawRoundRect(rect, radius, radius, paint)
            }
        }
    }

    // --- small view helpers ---

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun lp(w: Int = LinearLayout.LayoutParams.MATCH_PARENT, h: Int = LinearLayout.LayoutParams.WRAP_CONTENT, top: Int = 0) =
        LinearLayout.LayoutParams(w, h).apply { topMargin = dp(top) }

    private fun label(s: String, size: Float, color: Int = ink, face: Typeface = Typeface.DEFAULT) = TextView(this).apply {
        text = s
        textSize = size
        setTextColor(color)
        typeface = face
    }

    private fun column() = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

    private fun icon(res: Int, tint: Int) = ImageView(this).apply {
        setImageResource(res)
        imageTintList = ColorStateList.valueOf(tint)
    }

    private fun rounded(fill: Int, radius: Int, stroke: Int? = null, strokeDp: Int = 1) = GradientDrawable().apply {
        cornerRadius = dp(radius).toFloat()
        setColor(fill)
        if (stroke != null) setStroke(dp(strokeDp), stroke)
    }

    private fun ripple(content: Drawable, color: Int) = RippleDrawable(ColorStateList.valueOf(color), content, null)

    private fun button(label: String, textColor: Int, bg: Drawable, onClick: () -> Unit) = Button(this).apply {
        text = label
        isAllCaps = false
        textSize = 16f
        typeface = medium
        setTextColor(textColor)
        background = bg
        stateListAnimator = null
        setOnClickListener { onClick() }
    }

    private fun primaryButton(label: String, onClick: () -> Unit) = button(
        label,
        Color.WHITE,
        ripple(GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(Color.parseColor("#16A34A"), Color.parseColor("#047857"))).apply { cornerRadius = dp(99).toFloat() }, 0x33FFFFFF),
        onClick,
    ).apply { elevation = dp(3).toFloat() }

    private fun secondaryButton(label: String, onClick: () -> Unit) =
        button(label, ink, ripple(rounded(Color.WHITE, 99, line), 0x22000000), onClick).apply { textSize = 15f }

    private fun ago(ms: Long): String {
        val min = (System.currentTimeMillis() - ms) / 60_000
        return if (min < 60) "$min min" else "${min / 60} h"
    }
}
