package io.github.t0saki.velvettabletop.tv

import android.app.Application
import android.content.Context
import android.util.Log
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoRuntimeSettings
import kotlin.math.max

class VelvetTvApp : Application() {

    companion object {
        private const val TAG = "VelvetTvApp"

        @Volatile
        private var runtime: GeckoRuntime? = null

        fun getRuntime(context: Context): GeckoRuntime {
            return runtime ?: synchronized(this) {
                runtime ?: createRuntime(context.applicationContext).also { runtime = it }
            }
        }

        private fun createRuntime(appContext: Context): GeckoRuntime {
            val dm = appContext.resources.displayMetrics
            val longEdge = max(dm.widthPixels, dm.heightPixels)
            // Target ~1440px CSS width (1440x810 on 1080p) so both the full wide lg: layout
            // and the primary "Use as TV" button fit above the fold without scrolling.
            val targetDensity = (longEdge / 1440f).coerceAtLeast(1.0f)

            val settings = GeckoRuntimeSettings.Builder()
                .javaScriptEnabled(true)
                .consoleOutput(true)
                .displayDensityOverride(targetDensity)
                .build()

            return GeckoRuntime.create(appContext, settings).also { rt ->
                rt.webExtensionController
                    .installBuiltIn("resource://android/assets/tv-remote/")
                    .accept(
                        { Log.i(TAG, "Built-in tv-remote WebExtension installed") },
                        { err -> Log.e(TAG, "Failed to install tv-remote WebExtension", err) },
                    )
            }
        }
    }
}
