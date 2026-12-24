package io.github.t0saki.velvettabletop.tv

import android.content.Intent
import android.os.Bundle
import android.os.SystemClock
import android.text.InputType
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import org.mozilla.geckoview.AllowOrDeny
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoSessionSettings
import org.mozilla.geckoview.GeckoView
import org.mozilla.geckoview.WebRequestError

class MainActivity : AppCompatActivity() {

    companion object {
        private const val PREFS_NAME = "velvet_tv"
        private const val KEY_SERVER_URL = "server_url"
        private const val EXTRA_URL = "url"
        private const val EXTRA_SAVE = "save"
    }

    private lateinit var geckoView: GeckoView
    private lateinit var progressBar: ProgressBar
    private lateinit var errorOverlay: LinearLayout
    private lateinit var errorDetailText: TextView
    private lateinit var cursorOverlay: CursorOverlayView

    private lateinit var session: GeckoSession
    private var canGoBack = false
    private var currentUrl: String = ""
    private var menuDialog: AlertDialog? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        setContentView(R.layout.activity_main)
        applyImmersiveMode()

        geckoView = findViewById(R.id.gecko_view)
        progressBar = findViewById(R.id.progress_bar)
        errorOverlay = findViewById(R.id.error_overlay)
        errorDetailText = findViewById(R.id.error_detail)
        cursorOverlay = findViewById(R.id.cursor_overlay)

        findViewById<Button>(R.id.btn_retry).setOnClickListener {
            hideError()
            if (currentUrl.isNotBlank()) {
                session.loadUri(currentUrl)
            } else {
                showServerUrlDialog(forceEntry = true)
            }
        }
        findViewById<Button>(R.id.btn_settings).setOnClickListener {
            showServerUrlDialog(forceEntry = false)
        }

        setupGeckoSession()
        handleIntentOrLoadSaved(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIntentOrLoadSaved(intent)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            applyImmersiveMode()
        }
    }

    override fun onDestroy() {
        menuDialog?.dismiss()
        if (::session.isInitialized) {
            geckoView.releaseSession()
            session.close()
        }
        super.onDestroy()
    }

    private fun setupGeckoSession() {
        val runtime = VelvetTvApp.getRuntime(applicationContext)
        val sessionSettings = GeckoSessionSettings.Builder()
            .usePrivateMode(false)
            .build()

        session = GeckoSession(sessionSettings)

        session.permissionDelegate = object : GeckoSession.PermissionDelegate {
            override fun onContentPermissionRequest(
                session: GeckoSession,
                perm: GeckoSession.PermissionDelegate.ContentPermission,
            ): GeckoResult<Int> {
                return when (perm.permission) {
                    GeckoSession.PermissionDelegate.PERMISSION_AUTOPLAY_AUDIBLE,
                    GeckoSession.PermissionDelegate.PERMISSION_AUTOPLAY_INAUDIBLE,
                    GeckoSession.PermissionDelegate.PERMISSION_PERSISTENT_STORAGE,
                    GeckoSession.PermissionDelegate.PERMISSION_MEDIA_KEY_SYSTEM_ACCESS ->
                        GeckoResult.fromValue(GeckoSession.PermissionDelegate.ContentPermission.VALUE_ALLOW)
                    else ->
                        GeckoResult.fromValue(GeckoSession.PermissionDelegate.ContentPermission.VALUE_DENY)
                }
            }
        }

        session.progressDelegate = object : GeckoSession.ProgressDelegate {
            override fun onPageStart(session: GeckoSession, url: String) {
                runOnUiThread {
                    hideError()
                    progressBar.visibility = View.VISIBLE
                    progressBar.progress = 10
                }
            }

            override fun onProgressChange(session: GeckoSession, progress: Int) {
                runOnUiThread {
                    progressBar.progress = progress
                    if (progress >= 100) {
                        progressBar.visibility = View.GONE
                    }
                }
            }

            override fun onPageStop(session: GeckoSession, success: Boolean) {
                runOnUiThread {
                    progressBar.visibility = View.GONE
                }
            }
        }

        session.navigationDelegate = object : GeckoSession.NavigationDelegate {
            override fun onCanGoBack(session: GeckoSession, canGoBack: Boolean) {
                this@MainActivity.canGoBack = canGoBack
            }

            override fun onLoadRequest(
                session: GeckoSession,
                request: GeckoSession.NavigationDelegate.LoadRequest,
            ): GeckoResult<AllowOrDeny> {
                return GeckoResult.fromValue(AllowOrDeny.ALLOW)
            }

            override fun onLoadError(
                session: GeckoSession,
                uri: String?,
                error: WebRequestError,
            ): GeckoResult<String>? {
                runOnUiThread {
                    showError(uri ?: currentUrl, error.code)
                }
                return null
            }
        }

        session.open(runtime)
        geckoView.setSession(session)
        geckoView.requestFocus()
    }

    private fun handleIntentOrLoadSaved(intent: Intent?) {
        val extraUrl = intent?.getStringExtra(EXTRA_URL)?.trim().orEmpty()
        if (extraUrl.isNotEmpty()) {
            val normalized = normalizeUrl(extraUrl)
            val shouldSave = intent?.getBooleanExtra(EXTRA_SAVE, true) ?: true
            if (shouldSave) {
                saveServerUrl(normalized)
            }
            loadUrl(normalized)
            return
        }

        val saved = getSavedServerUrl()
        if (saved.isNotEmpty()) {
            loadUrl(saved)
            return
        }

        val builtInDefault = BuildConfig.DEFAULT_URL.trim()
        if (builtInDefault.isNotEmpty()) {
            val normalized = normalizeUrl(builtInDefault)
            saveServerUrl(normalized)
            loadUrl(normalized)
            return
        }

        showServerUrlDialog(forceEntry = true)
    }

    private fun loadUrl(url: String) {
        currentUrl = url
        hideError()
        progressBar.visibility = View.VISIBLE
        progressBar.progress = 15
        session.loadUri(url)
        geckoView.requestFocus()
    }

    private fun getSavedServerUrl(): String {
        val prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
        return prefs.getString(KEY_SERVER_URL, "")?.trim().orEmpty()
    }

    private fun saveServerUrl(url: String) {
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
            .edit()
            .putString(KEY_SERVER_URL, url)
            .apply()
    }

    private fun normalizeUrl(raw: String): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return ""
        if (trimmed.startsWith("http://", ignoreCase = true) ||
            trimmed.startsWith("https://", ignoreCase = true)
        ) {
            return trimmed
        }
        val hostPart = trimmed.substringBefore("/").substringBefore("?")
        val isLocal = hostPart.startsWith("192.168.") ||
            hostPart.startsWith("10.") ||
            hostPart.startsWith("172.") ||
            hostPart.startsWith("localhost") ||
            hostPart.startsWith("127.") ||
            hostPart.contains(":")
        val scheme = if (isLocal) "http://" else "https://"
        return scheme + trimmed
    }

    private fun showError(uri: String, errorCode: Int) {
        progressBar.visibility = View.GONE
        errorDetailText.text = getString(R.string.error_detail_fmt, uri, errorCode)
        errorOverlay.visibility = View.VISIBLE
        findViewById<Button>(R.id.btn_retry).requestFocus()
    }

    private fun hideError() {
        errorOverlay.visibility = View.GONE
    }

    private fun showQuickMenu() {
        if (menuDialog?.isShowing == true) return

        val cursorLabel = if (cursorOverlay.cursorActive) {
            getString(R.string.menu_cursor_off)
        } else {
            getString(R.string.menu_cursor_on)
        }

        val items = arrayOf(
            getString(R.string.menu_home),
            getString(R.string.menu_reload),
            cursorLabel,
            getString(R.string.menu_set_url),
            getString(R.string.menu_exit),
        )

        menuDialog = AlertDialog.Builder(this, R.style.Theme_VelvetTv_Dialog)
            .setTitle(R.string.app_name)
            .setItems(items) { _, which ->
                when (which) {
                    0 -> {
                        val target = getSavedServerUrl().ifEmpty { currentUrl }
                        if (target.isNotEmpty()) loadUrl(target) else showServerUrlDialog(true)
                    }
                    1 -> session.reload()
                    2 -> {
                        val next = !cursorOverlay.cursorActive
                        cursorOverlay.cursorActive = next
                        val msg = if (next) R.string.toast_cursor_on else R.string.toast_cursor_off
                        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
                    }
                    3 -> showServerUrlDialog(forceEntry = false)
                    4 -> finish()
                }
            }
            .setOnDismissListener {
                applyImmersiveMode()
                if (errorOverlay.visibility != View.VISIBLE) {
                    geckoView.requestFocus()
                }
            }
            .show()
    }

    private fun showServerUrlDialog(forceEntry: Boolean) {
        val input = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
            hint = getString(R.string.url_hint)
            setText(getSavedServerUrl().ifEmpty { currentUrl })
            setSelection(text.length)
            setSingleLine(true)
        }

        val padding = (20 * resources.displayMetrics.density).toInt()
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(padding, padding / 2, padding, 0)
            addView(input)
        }

        val builder = AlertDialog.Builder(this, R.style.Theme_VelvetTv_Dialog)
            .setTitle(R.string.dialog_url_title)
            .setMessage(R.string.dialog_url_message)
            .setView(container)
            .setPositiveButton(R.string.action_connect) { _, _ ->
                val raw = input.text.toString().trim()
                if (raw.isEmpty()) {
                    Toast.makeText(this, R.string.toast_url_empty, Toast.LENGTH_SHORT).show()
                    if (forceEntry) showServerUrlDialog(forceEntry = true)
                    return@setPositiveButton
                }
                val normalized = normalizeUrl(raw)
                saveServerUrl(normalized)
                loadUrl(normalized)
            }

        if (!forceEntry) {
            builder.setNegativeButton(android.R.string.cancel, null)
        } else {
            builder.setNegativeButton(R.string.menu_exit) { _, _ -> finish() }
            builder.setCancelable(false)
        }

        builder.setOnDismissListener { applyImmersiveMode() }
        builder.show()
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val code = event.keyCode

        if (code == KeyEvent.KEYCODE_MENU) {
            if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                showQuickMenu()
            }
            return true
        }

        if (code == KeyEvent.KEYCODE_BACK) {
            if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                if (cursorOverlay.cursorActive) {
                    cursorOverlay.cursorActive = false
                    Toast.makeText(this, R.string.toast_cursor_off, Toast.LENGTH_SHORT).show()
                } else if (errorOverlay.visibility != View.VISIBLE && canGoBack) {
                    session.goBack()
                } else {
                    showQuickMenu()
                }
            }
            return true
        }

        if (cursorOverlay.cursorActive && errorOverlay.visibility != View.VISIBLE) {
            if (handleCursorKeyEvent(event)) {
                return true
            }
        }

        // Map TV remote OK/Center to Enter when GeckoView is active so buttons trigger reliably.
        if (code == KeyEvent.KEYCODE_DPAD_CENTER &&
            errorOverlay.visibility != View.VISIBLE &&
            !cursorOverlay.cursorActive
        ) {
            val enterEvent = KeyEvent(
                event.downTime,
                event.eventTime,
                event.action,
                KeyEvent.KEYCODE_ENTER,
                event.repeatCount,
                event.metaState,
                event.deviceId,
                event.scanCode,
                event.flags,
                event.source,
            )
            return super.dispatchKeyEvent(enterEvent)
        }

        return super.dispatchKeyEvent(event)
    }

    private fun handleCursorKeyEvent(event: KeyEvent): Boolean {
        val step = (24f + (event.repeatCount.coerceAtMost(10) * 6f))
        return when (event.keyCode) {
            KeyEvent.KEYCODE_DPAD_LEFT -> {
                if (event.action == KeyEvent.ACTION_DOWN) cursorOverlay.moveBy(-step, 0f)
                true
            }
            KeyEvent.KEYCODE_DPAD_RIGHT -> {
                if (event.action == KeyEvent.ACTION_DOWN) cursorOverlay.moveBy(step, 0f)
                true
            }
            KeyEvent.KEYCODE_DPAD_UP -> {
                if (event.action == KeyEvent.ACTION_DOWN) cursorOverlay.moveBy(0f, -step)
                true
            }
            KeyEvent.KEYCODE_DPAD_DOWN -> {
                if (event.action == KeyEvent.ACTION_DOWN) cursorOverlay.moveBy(0f, step)
                true
            }
            KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER -> {
                if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                    dispatchClickAtCursor()
                }
                true
            }
            else -> false
        }
    }

    private fun dispatchClickAtCursor() {
        val x = cursorOverlay.cursorX
        val y = cursorOverlay.cursorY
        val downTime = SystemClock.uptimeMillis()
        val down = MotionEvent.obtain(downTime, downTime, MotionEvent.ACTION_DOWN, x, y, 0)
        val up = MotionEvent.obtain(downTime, downTime + 40, MotionEvent.ACTION_UP, x, y, 0)
        geckoView.dispatchTouchEvent(down)
        geckoView.dispatchTouchEvent(up)
        down.recycle()
        up.recycle()
    }

    @Suppress("DEPRECATION")
    private fun applyImmersiveMode() {
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            )
    }
}
