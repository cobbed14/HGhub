package com.hghub.huangguo

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.pm.ActivityInfo
import android.os.Bundle
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.annotation.Keep
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class MainActivity : TauriActivity() {
  private var systemBarsLight: Boolean? = null
  private var immersive: Boolean = false
  private var keepScreenOn: Boolean = false

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    applySystemBars()
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    // 仅暴露给本应用的本地页面；外部导航已被 Rust navigation-guard 拦截。
    webView.addJavascriptInterface(NativeBridge(), "HGhubAndroid")
  }

  @Keep
  private inner class NativeBridge {
    @JavascriptInterface
    fun copyText(text: String): Boolean {
      return try {
        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText("HGhub", text))
        true
      } catch (_: Throwable) {
        false
      }
    }

    @JavascriptInterface
    fun setOrientation(landscape: Boolean) {
      runOnUiThread {
        requestedOrientation = if (landscape) {
          ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        } else {
          ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
      }
    }

    @JavascriptInterface
    fun setImmersive(enabled: Boolean) {
      runOnUiThread {
        immersive = enabled
        applySystemBars()
      }
    }

    @JavascriptInterface
    fun setSystemBarsLight(light: Boolean) {
      runOnUiThread {
        systemBarsLight = light
        applySystemBars()
      }
    }

    @JavascriptInterface
    fun setKeepScreenOn(enabled: Boolean) {
      runOnUiThread {
        keepScreenOn = enabled
        applyScreenOn()
      }
    }
  }

  private fun applySystemBars() {
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    if (immersive) {
      controller.systemBarsBehavior =
        WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      controller.hide(WindowInsetsCompat.Type.systemBars())
    } else {
      controller.show(WindowInsetsCompat.Type.systemBars())
    }
    systemBarsLight?.let {
      controller.isAppearanceLightStatusBars = it
      controller.isAppearanceLightNavigationBars = it
    }
  }

  private fun applyScreenOn() {
    if (keepScreenOn) {
      window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    } else {
      window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }
  }
}
