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
import android.graphics.drawable.LayerDrawable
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
import java.util.concurrent.RejectedExecutionException

/**
 * The only screen. Not connected: three steps (usage access, code from the site, automatic upload).
 * Connected: today's minutes per hour, the last upload, warnings, disconnect.
 * Built in code, without layouts or AppCompat, to keep the app tiny.
 * Look: the OutThere brand from the site's OC39 theme (cream ground, forest ink, playful colour cards, Inter) (OC48).
 */
class MainActivity : Activity() {
    // The site's OC39 palette (web/app/globals.css): stone is remapped to cream neutrals, green to forest.
    private val ink = Color.parseColor("#1E3D30")
    private val body = Color.parseColor("#5C5848")
    private val muted = Color.parseColor("#75705F")
    private val line = Color.parseColor("#EAE0C8")
    private val lineStrong = Color.parseColor("#D8CCAF")
    private val soft = Color.parseColor("#F6EEDA")
    private val ground = Color.parseColor("#FCF6E6")
    private val fur = Color.parseColor("#FDA245")
    private val mint = Color.parseColor("#BFE8D2")
    private val butter = Color.parseColor("#FDE68A")
    private val blush = Color.parseColor("#FFB8A3")
    private val outline = Color.parseColor("#7A3E12")
    private val green = Color.parseColor("#2E6447")
    private val greenBar = Color.parseColor("#5E9C78")
    private val red = Color.parseColor("#B91C1C")
    private val worker = Executors.newSingleThreadExecutor()

    // Inter, bundled in res/font (OFL licence in res/raw/inter_license.txt).
    private val regular: Typeface by lazy { resources.getFont(R.font.inter_regular) }
    private val medium: Typeface by lazy { resources.getFont(R.font.inter_semibold) }
    private val bold: Typeface by lazy { resources.getFont(R.font.inter_bold) }
    private val heavy: Typeface by lazy { resources.getFont(R.font.inter_extrabold) }
    private val black: Typeface by lazy { resources.getFont(R.font.inter_black) }

    private lateinit var stepPill: TextView
    private lateinit var progress: List<View>
    private lateinit var noticeWrap: View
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
        noticeBox = label("", 15f, ink, bold).apply { setLineSpacing(0f, 1.2f) }
        noticeWrap = hamsterNote(noticeBox, null).apply { visibility = View.GONE }
        errorBox = label("", 13f, Color.parseColor("#991B1B"), medium).apply {
            background = rounded(Color.parseColor("#FEF2F2"), 16, Color.parseColor("#FECACA"))
            setPadding(dp(14), dp(12), dp(14), dp(12))
            setLineSpacing(0f, 1.2f)
            visibility = View.GONE
        }
        root.addView(noticeWrap, lp(top = 16))
        root.addView(errorBox, lp(top = 16))
        setupBox = setupScreen()
        connectedBox = connectedScreen()
        root.addView(setupBox, lp(top = 4))
        root.addView(connectedBox, lp(top = 4))
        batteryBanner = banner(R.drawable.ic_battery, "Optimizarea bateriei poate întârzia trimiterea.", "Atinge ca s-o oprești.") { askBatteryExemption() }
        root.addView(batteryBanner, lp(top = 16))
        root.addView(privacyNote(), lp(top = 24))

        // Plain cream ground, as on the site (the OC39 theme dropped the background blobs).
        val page = FrameLayout(this).apply {
            setBackgroundColor(ground)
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
        addView(logo())
        addView(View(this@MainActivity), LinearLayout.LayoutParams(0, 1, 1f))
        stepPill = label("", 12f, ink, bold).apply {
            setPadding(dp(12), dp(6), dp(12), dp(6))
            compoundDrawablePadding = dp(6)
        }
        addView(stepPill)
    }

    /** The site's logo: the hamster peeking over the "OutThere" wordmark, its paws on the letters. */
    private fun logo(): View = FrameLayout(this).apply {
        contentDescription = "OutThere"
        val hamsterH = dp(28)
        addView(
            label("OutThere", 24f, ink, black).apply { letterSpacing = -0.03f; includeFontPadding = false },
            FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER_HORIZONTAL).apply { topMargin = hamsterH - dp(7) },
        )
        addView(
            ImageView(this@MainActivity).apply { setImageResource(R.drawable.brand_hamster_peek); importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO },
            FrameLayout.LayoutParams(hamsterH * 485 / 297, hamsterH, Gravity.TOP or Gravity.CENTER_HORIZONTAL),
        )
    }

    private fun setupScreen(): LinearLayout = column().apply {
        addView(label("Leagă telefonul de contul tău", 30f, ink, heavy).apply { letterSpacing = -0.03f; setLineSpacing(0f, 1.05f) }, lp(top = 20))
        addView(label("Trimitem pe site doar când și cât folosești aplicațiile, ca să-ți propunem activități la orele potrivite.", 15f, body).apply { setLineSpacing(0f, 1.3f) }, lp(top = 10))

        val bar = LinearLayout(this@MainActivity).apply { orientation = LinearLayout.HORIZONTAL }
        progress = List(3) { i ->
            View(this@MainActivity).also { bar.addView(it, LinearLayout.LayoutParams(0, dp(8), 1f).apply { if (i > 0) marginStart = dp(6) }) }
        }
        addView(bar, lp(top = 18))

        // 1. Usage access: a done row, or a mint card with the button.
        step1Done = stepRow(doneBadge(), "Acces la datele de utilizare", "Gata", green, dashed = false)
        step1Active = activeCard(mint, numberBadge(1, active = true), "Acces la datele de utilizare").apply {
            addView(label("Apasă butonul, caută OutThere în listă și pornește accesul.", 14f, ink).apply { setLineSpacing(0f, 1.3f) }, lp(top = 14))
            addView(primaryButton("Deschide setarea") { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }, lp(h = dp(52), top = 16))
        }
        addView(step1Done, lp(top = 18))
        addView(step1Active, lp(top = 18))

        // 2. The code from the site, in six boxes over one hidden field, on a butter card.
        addView(activeCard(butter, numberBadge(2, active = true), "Introdu codul de pe site").apply {
            addView(label("Pe site, la Telefon, apasă „Generează cod”. Codul e valabil 10 minute.", 14f, ink).apply { setLineSpacing(0f, 1.3f) }, lp(top = 14))
            addView(eyebrow("Cod de conectare", ink), lp(top = 16))
            addView(codeField(), lp(h = dp(56), top = 8))
            connectButton = primaryButton("Conectează") { connect() }
            addView(connectButton, lp(h = dp(52), top = 16))
        }, lp(top = 18))

        // 3. Upload: nothing to do, it starts by itself.
        addView(stepRow(numberBadge(3, active = false), "Trimitere automată", "Pornește singură după conectare", muted, dashed = true), lp(top = 18))
    }

    private fun connectedScreen(): LinearLayout = column().apply {
        addView(hamsterNote(label("Ești conectat!", 17f, ink, heavy), "Trimitem singuri, o dată pe oră. Poți închide aplicația liniștit."), lp(top = 12))

        // Today: total, busiest two hours, minutes per hour, on a mint card stacked on butter and blush (the site's feed card).
        val hero = column().apply {
            background = rounded(mint, 28)
            setPadding(dp(22), dp(22), dp(22), dp(18))
            addView(eyebrow("Azi pe telefon", body))
            todayValue = label("–", 52f, ink, black).apply { letterSpacing = -0.04f; includeFontPadding = false }
            todayUnit = label("min", 18f, ink, bold)
            addView(LinearLayout(this@MainActivity).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.BOTTOM
                addView(todayValue)
                addView(todayUnit, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { marginStart = dp(6); bottomMargin = dp(6) })
            }, lp(top = 6))
            todayPeak = label("", 14f, ink, medium)
            addView(todayPeak, lp(top = 6))
            chart = HourChart(this@MainActivity)
            addView(chart, lp(h = dp(76), top = 16))
            addView(LinearLayout(this@MainActivity).apply {
                orientation = LinearLayout.HORIZONTAL
                listOf("00", "06", "12", "18", "23").forEachIndexed { i, h ->
                    if (i > 0) addView(View(this@MainActivity), LinearLayout.LayoutParams(0, 1, 1f))
                    addView(label(h, 11f, body, medium))
                }
            }, lp(top = 6))
        }
        addView(FrameLayout(this@MainActivity).apply {
            addView(View(this@MainActivity).apply { background = rounded(butter, 28) },
                FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, dp(40), Gravity.BOTTOM).apply { leftMargin = dp(24); rightMargin = dp(24) })
            addView(View(this@MainActivity).apply { background = rounded(blush, 28) },
                FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, dp(40), Gravity.BOTTOM).apply { leftMargin = dp(12); rightMargin = dp(12); bottomMargin = dp(12) })
            addView(hero, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(24) })
        }, lp(top = 20))

        // Last upload and this phone.
        syncTitle = label("", 15f, ink, bold)
        syncSub = label("", 13f, body)
        val device = "${Build.MANUFACTURER.replaceFirstChar { it.uppercase() }} ${Build.MODEL}".trim()
        addView(column().apply {
            background = rounded(Color.WHITE, 24, line)
            setPadding(dp(16), dp(6), dp(16), dp(6))
            addView(infoRow(R.drawable.ic_sync, ink, mint, syncTitle, syncSub))
            addView(View(this@MainActivity).apply { setBackgroundColor(soft) }, lp(h = dp(1)))
            addView(infoRow(R.drawable.ic_phone, ink, butter, label(device, 15f, ink, bold), label("Legat de contul tău", 13f, body)))
        }, lp(top = 16))

        accessBanner = banner(R.drawable.ic_info, "Accesul la datele de utilizare e oprit.", "Atinge ca să-l pornești din nou.") {
            startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
        }
        addView(accessBanner, lp(top = 16))
        addView(secondaryButton("Deconectează telefonul") { askDisconnect() }, lp(h = dp(52), top = 24))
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

    /** System pop-up "Let OutThere always run in the background?"; falls back to the settings list. */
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

    private fun runAsync(block: () -> Unit) {
        if (worker.isShutdown) return
        try {
            worker.execute(block)
        } catch (_: RejectedExecutionException) {
            // Activity is tearing down (e.g. screen rotation).
        }
    }

    private fun runIfAlive(block: () -> Unit) {
        runOnUiThread {
            if (!isFinishing && !isDestroyed) block()
        }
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
        val app = applicationContext
        runAsync {
            val error = try {
                val token = api.pair(code, deviceName)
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
            }
            runIfAlive {
                connectButton.isEnabled = true
                connectButton.text = "Conectează"
                if (error != null) {
                    showError(error)
                } else {
                    codeInput.setText("")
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
                setColor(ground)
                val r = dp(28).toFloat()
                cornerRadii = floatArrayOf(r, r, r, r, 0f, 0f, 0f, 0f)
            }
            setPadding(dp(20), dp(12), dp(20), dp(28))
            addView(View(this@MainActivity).apply { background = rounded(lineStrong, 99) }, LinearLayout.LayoutParams(dp(40), dp(4)).apply { gravity = Gravity.CENTER_HORIZONTAL })
            addView(FrameLayout(this@MainActivity).apply {
                background = rounded(blush, 16)
                addView(icon(R.drawable.ic_unlink, outline), FrameLayout.LayoutParams(dp(22), dp(22), Gravity.CENTER))
            }, LinearLayout.LayoutParams(dp(48), dp(48)).apply { topMargin = dp(20) })
            addView(label("Deconectezi telefonul?", 24f, ink, heavy).apply { letterSpacing = -0.03f }, lp(top = 12))
            addView(label("Telefonul nu mai trimite date. Poți șterge și ce a trimis până acum de pe server.", 14f, body).apply { setLineSpacing(0f, 1.25f) }, lp(top = 8))
            addView(button("Deconectează", Color.WHITE, ripple(rounded(ink, 99), 0x33FFFFFF)) { dialog.dismiss(); disconnect(deleteData = false) }, lp(h = dp(52), top = 20))
            addView(button("Deconectează și șterge datele", red, ripple(rounded(Color.WHITE, 99, red, 2), 0x22B91C1C)) { dialog.dismiss(); disconnect(deleteData = true) }, lp(h = dp(52), top = 12))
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
        val app = applicationContext
        runAsync {
            val error = try {
                SupabaseApi.fromBuildConfig().unpair(token, deleteData)
                if (deleteData) {
                    Sync.cancel(app)
                    Prefs(app).disconnect()
                }
                null
            } catch (e: Exception) {
                e.message ?: "fără răspuns"
            }
            runIfAlive {
                if (deleteData && error == null) refresh()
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
        val app = applicationContext
        runAsync {
            Sync.run(app)
            runIfAlive { refresh() }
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
            stepPill.background = rounded(mint, 99)
            val dot = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(green); setBounds(0, 0, dp(8), dp(8)) }
            stepPill.setCompoundDrawablesRelative(dot, null, null, null)
        } else {
            stepPill.text = "Pasul ${if (access) 2 else 1} din 3"
            stepPill.background = rounded(butter, 99)
            stepPill.setCompoundDrawablesRelative(null, null, null, null)
        }
        progress.forEachIndexed { i, v -> v.background = rounded(if (i == 0 || (i == 1 && access)) fur else line, 99) }
        step1Done.visibility = if (access) View.VISIBLE else View.GONE
        step1Active.visibility = if (access) View.GONE else View.VISIBLE
        noticeWrap.visibility = View.GONE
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
        runAsync {
            val start = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
            val perHour = IntArray(24)
            reader.hourlyRows(start, System.currentTimeMillis()).forEach { if (it.hour in 0..23) perHour[it.hour] += it.minutes }
            runIfAlive { showToday(perHour) }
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
        noticeWrap.visibility = View.VISIBLE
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
            label("", 24f, ink, heavy).apply { gravity = Gravity.CENTER }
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
                i == current -> rounded(Color.WHITE, 14, ink, 2)
                i < code.length -> rounded(Color.WHITE, 14, lineStrong)
                else -> rounded(Color.WHITE, 14, Color.WHITE)
            }
        }
    }

    private fun stepRow(badge: View, title: String, sub: String, subColor: Int, dashed: Boolean): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        background = GradientDrawable().apply {
            cornerRadius = dp(24).toFloat()
            setColor(if (dashed) Color.TRANSPARENT else Color.WHITE)
            if (dashed) setStroke(dp(2), lineStrong, dp(6).toFloat(), dp(5).toFloat()) else setStroke(dp(1), line)
        }
        setPadding(dp(16), dp(14), dp(16), dp(14))
        addView(badge, LinearLayout.LayoutParams(dp(34), dp(34)))
        addView(column().apply {
            addView(label(title, 15f, if (dashed) body else ink, bold))
            addView(label(sub, 13f, subColor, if (dashed) regular else medium))
        }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(12) })
    }

    /** The step you are on: a colour card with an ink outline and a hard offset shadow, like the site's hamster notes. */
    private fun activeCard(fill: Int, badge: View, title: String): LinearLayout = column().apply {
        background = popCard(fill, 24)
        setPadding(dp(18), dp(18), dp(18) + pop, dp(18) + pop)
        addView(LinearLayout(this@MainActivity).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            addView(badge, LinearLayout.LayoutParams(dp(34), dp(34)))
            addView(label(title, 17f, ink, heavy).apply { letterSpacing = -0.01f }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(12) })
        })
    }

    private fun doneBadge(): View = FrameLayout(this).apply {
        background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(green) }
        addView(icon(R.drawable.ic_check, Color.WHITE), FrameLayout.LayoutParams(dp(16), dp(16), Gravity.CENTER))
    }

    private fun numberBadge(n: Int, active: Boolean): View = label("$n", 15f, if (active) ink else muted, heavy).apply {
        gravity = Gravity.CENTER
        background = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(if (active) Color.WHITE else soft)
            if (active) setStroke(dp(2), ink)
        }
    }

    private fun infoRow(iconRes: Int, tint: Int, tileColor: Int, title: TextView, sub: TextView): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(0, dp(12), 0, dp(12))
        addView(FrameLayout(this@MainActivity).apply {
            background = rounded(tileColor, 14)
            addView(icon(iconRes, tint), FrameLayout.LayoutParams(dp(20), dp(20), Gravity.CENTER))
        }, LinearLayout.LayoutParams(dp(40), dp(40)))
        addView(column().apply { addView(title); addView(sub) }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(12) })
    }

    /** Butter, tappable warning: icon, bold first sentence, the action, a chevron. */
    private fun banner(iconRes: Int, title: String, action: String, onClick: () -> Unit): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        background = ripple(rounded(Color.parseColor("#FEF3C7"), 20, butter, 2), 0x227A3E12)
        setPadding(dp(14), dp(12), dp(14), dp(12))
        isClickable = true
        isFocusable = true
        setOnClickListener { onClick() }
        addView(icon(iconRes, outline), LinearLayout.LayoutParams(dp(20), dp(20)))
        addView(column().apply {
            addView(label(title, 13f, outline, bold))
            addView(label(action, 13f, outline))
        }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(12); marginEnd = dp(8) })
        addView(icon(R.drawable.ic_chevron, outline), LinearLayout.LayoutParams(dp(16), dp(16)))
    }

    /** The waving hamster with a speech bubble, as in the site's HamsterNote. */
    private fun hamsterNote(title: TextView, text: String?): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.BOTTOM
        val h = dp(84)
        addView(
            ImageView(this@MainActivity).apply { setImageResource(R.drawable.brand_hamster_wave); importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO },
            LinearLayout.LayoutParams(h * 420 / 515, h),
        )
        addView(column().apply {
            background = popCard(Color.WHITE, 22)
            setPadding(dp(14), dp(12), dp(14) + pop, dp(12) + pop)
            addView(title)
            if (text != null) addView(label(text, 13f, body).apply { setLineSpacing(0f, 1.25f) }, lp(top = 2))
        }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(8); bottomMargin = dp(10) })
    }

    private fun privacyNote(): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        addView(icon(R.drawable.ic_lock, muted), LinearLayout.LayoutParams(dp(16), dp(16)).apply { topMargin = dp(2) })
        addView(
            label("Pleacă doar numele aplicației, categoria, ziua, ora și minutele. Fără conținut, fără locație.", 12f, body).apply { setLineSpacing(0f, 1.25f) },
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(10) },
        )
    }

    /** Minutes per hour of today, on the mint card: done hours green, the busiest two ink, later hours faint white. */
    private inner class HourChart(context: Context) : View(context) {
        private var minutes = IntArray(24)
        private var now = 0
        private var peak = -1
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val rect = RectF()
        private val later = Color.argb(150, 255, 255, 255)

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
            val radius = dp(4).toFloat()
            for (h in 0 until 24) {
                val barH = maxOf(dp(4).toFloat(), height * minOf(minutes[h], 60) / 60f)
                val x = h * (w + gap)
                rect.set(x, height - barH, x + w, height.toFloat())
                paint.color = when {
                    h > now -> later
                    peak >= 0 && (h == peak || h == peak + 1) -> ink
                    else -> greenBar
                }
                canvas.drawRoundRect(rect, radius, radius, paint)
            }
        }
    }

    // --- small view helpers ---

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    /** Offset of the hard shadow under [popCard]; views using it add this to their right and bottom padding. */
    private val pop: Int get() = dp(4)

    private fun lp(w: Int = LinearLayout.LayoutParams.MATCH_PARENT, h: Int = LinearLayout.LayoutParams.WRAP_CONTENT, top: Int = 0) =
        LinearLayout.LayoutParams(w, h).apply { topMargin = dp(top) }

    private fun label(s: String, size: Float, color: Int = ink, face: Typeface = regular) = TextView(this).apply {
        text = s
        textSize = size
        setTextColor(color)
        typeface = face
    }

    /** Small uppercase heading, like the site's CardTitle. */
    private fun eyebrow(s: String, color: Int) = label(s.uppercase(), 12f, color, heavy).apply { letterSpacing = 0.08f }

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

    /** A card with a 2 dp ink outline and a solid ink shadow [pop] down and to the right. */
    private fun popCard(fill: Int, radius: Int): Drawable =
        LayerDrawable(arrayOf(rounded(ink, radius), rounded(fill, radius, ink, 2))).apply {
            setLayerInset(0, pop, pop, 0, 0)
            setLayerInset(1, 0, 0, pop, pop)
        }

    private fun ripple(content: Drawable, color: Int) = RippleDrawable(ColorStateList.valueOf(color), content, null)

    private fun button(label: String, textColor: Int, bg: Drawable, onClick: () -> Unit) = Button(this).apply {
        text = label
        isAllCaps = false
        textSize = 16f
        typeface = bold
        letterSpacing = 0f
        setTextColor(textColor)
        background = bg
        stateListAnimator = null
        setOnClickListener { onClick() }
    }

    /** Dark ink pill, the site's primary button. */
    private fun primaryButton(label: String, onClick: () -> Unit) =
        button(label, Color.WHITE, ripple(rounded(ink, 99), 0x33FFFFFF), onClick)

    /** White pill with an ink outline, the site's secondary button. */
    private fun secondaryButton(label: String, onClick: () -> Unit) =
        button(label, ink, ripple(rounded(Color.WHITE, 99, ink, 2), 0x221E3D30), onClick)

    private fun ago(ms: Long): String {
        val min = (System.currentTimeMillis() - ms) / 60_000
        return if (min < 60) "$min min" else "${min / 60} h"
    }
}
