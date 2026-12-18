package com.player37.app

import android.os.Bundle
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    // Drawn edge to edge (Android 15 on), the page went under the status bar
    // (kr37's Pixel 6a, 18 Dec 2026: the clock over the top bar). The page is
    // kept clear of the status and navigation bars, a notch and the
    // on-screen keyboard: its view is padded by what Android says they take.
    val root = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
      v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      WindowInsetsCompat.CONSUMED
    }
  }

  // Back on screen, the web view told again that it's shown. The screen went
  // off with 37 Player in front, and woken and unlocked, the app had the
  // focus but its page still thought itself hidden (document.hidden) and
  // drew nothing: a white screen (kr37's Pixel 6a, 18 Dec 2026). The web
  // view hides its page while it's paused or its window isn't visible; both
  // are said again here, which does nothing when they're already so.
  override fun onResume() {
    super.onResume()
    window.decorView.post { showPage() }
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) showPage()
  }

  private fun describe(wv: WebView?): String =
    if (wv == null) "no web view in the window" else "web view ${wv.width}x${wv.height}, attached ${wv.isAttachedToWindow}, visibility ${wv.visibility}, window visibility ${wv.windowVisibility}, shown ${wv.isShown}, parent ${wv.parent?.javaClass?.simpleName}"

  private var made: WebView? = null

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    made = webView
    Log.i("p37", "web view made (activity ${hashCode()}): " + describe(webView))
    webView.post { Log.i("p37", "web view a moment later: " + describe(webView)) }
  }

  private fun showPage() {
    val wv = findWebView(window.decorView) ?: made
    Log.i("p37", "back on screen (activity ${hashCode()}, in its window: ${findWebView(window.decorView) != null}): " + describe(wv))
    if (wv == null) return
    wv.onResume()
    if (wv.visibility != View.VISIBLE) wv.visibility = View.VISIBLE
    wv.dispatchWindowVisibilityChanged(View.VISIBLE)
    wv.invalidate()
  }

  private fun findWebView(v: View): WebView? {
    if (v is WebView) return v
    if (v is ViewGroup) for (i in 0 until v.childCount) findWebView(v.getChildAt(i))?.let { return it }
    return null
  }
}
