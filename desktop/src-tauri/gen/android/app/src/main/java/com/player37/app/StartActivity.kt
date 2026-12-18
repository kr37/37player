package com.player37.app

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.StatFs
import android.util.Log
import android.view.Gravity
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import org.json.JSONObject
import java.io.File

// The app's first screen (its launcher), before 37 Player itself
// (MainActivity, where Tauri starts). Almost always it goes straight on.
//
// Once, it moves the libraries (the android branch; kr37, 18 Dec 2026): they
// were in the app's folder in Android › data, which the Files app and other
// file managers can't open; now they're in its folder in Android › media,
// which they show (files.rs, android_home). Android won't rename between
// the two ("Cross-device link"), so they're copied, and a library can be
// big (kr37's was 3 GB): here, before Tauri starts, so nothing uses the
// library while it's copied, off the main thread, with its progress shown.
// The copy is made under a temporary name, each file checked by its size,
// then renamed into place (within Android › media a rename works), the
// list of folders (roots.json) changed to the new place, and only then the
// old taken away. If anything fails, nothing changes: the old place stays
// in use, and a half-made copy is cleared the next time.
class StartActivity : Activity() {
  private val main = Handler(Looper.getMainLooper())

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val docs = getExternalFilesDir(android.os.Environment.DIRECTORY_DOCUMENTS)
    val media = try { externalMediaDirs.firstOrNull() } catch (e: Exception) { null }
    val old = docs?.let { File(it, LIBS) }
    val new = media?.let { File(it, LIBS) }
    if (old == null || new == null || !old.isDirectory || new.exists()) { goOn(); return }

    val text = TextView(this).apply { textSize = 18f; gravity = Gravity.CENTER }
    val bar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply { max = 1000 }
    setContentView(LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER; setPadding(64, 64, 64, 64)
      addView(text); addView(bar)
    })
    text.text = "Moving your libraries to where the Files app can see them…"

    Thread {
      val result = try { move(old, new) { done, total ->
        main.post {
          bar.progress = if (total > 0) (done * 1000 / total).toInt() else 0
          text.text = "Moving your libraries to where the Files app can see them…\n\n${gb(done)} of ${gb(total)}"
        }
      } } catch (e: Exception) { "not moved: " + e.message }
      Log.i("p37", "libraries: $result")
      main.post { goOn() }
    }.start()
  }

  private fun goOn() {
    startActivity(Intent(this, MainActivity::class.java).apply {
      intent?.extras?.let { putExtras(it) }
      data = intent?.data
    })
    finish()
    overridePendingTransition(0, 0)
  }

  private fun move(old: File, new: File, progress: (Long, Long) -> Unit): String {
    val temp = File(new.parentFile, "$LIBS.moving")
    if (temp.exists()) temp.deleteRecursively()
    val total = size(old)
    val free = StatFs(new.parentFile!!.path).availableBytes
    if (free < total + (200L shl 20)) return "not moved: ${gb(total)} won't fit in ${gb(free)}"
    var done = 0L
    var last = 0L
    fun copy(from: File, to: File) {
      if (from.isDirectory) {
        if (!to.isDirectory && !to.mkdirs()) throw Exception("couldn't make ${to.path}")
        for (f in from.listFiles() ?: throw Exception("couldn't read ${from.path}")) copy(f, File(to, f.name))
      } else {
        from.inputStream().use { i -> to.outputStream().use { o ->
          val buf = ByteArray(1 shl 20)
          while (true) {
            val n = i.read(buf); if (n < 0) break
            o.write(buf, 0, n); done += n
            if (done - last > (16L shl 20)) { last = done; progress(done, total) }
          }
        } }
        if (to.length() != from.length()) throw Exception("${from.name} came over short")
      }
    }
    try {
      copy(old, temp)
      if (size(temp) != total) throw Exception("the copy isn't the same size")
      if (!temp.renameTo(new)) throw Exception("couldn't rename the copy into place")
    } catch (e: Exception) {
      temp.deleteRecursively()
      return "not moved: " + e.message
    }
    progress(total, total)
    // The list of folders follows: every one inside the old place, now inside the new.
    val roots = File(dataDir, "roots.json")
    try {
      if (roots.exists()) {
        val j = JSONObject(roots.readText())
        val out = JSONObject()
        val o = old.path; val n = new.path
        for (k in j.keys()) {
          val v = j.getString(k)
          out.put(k, if (v == o) n else if (v.startsWith("$o/")) n + v.substring(o.length) else v)
        }
        val t = File(dataDir, "roots.json.moving")
        t.writeText(out.toString(2))
        if (!t.renameTo(roots)) throw Exception("couldn't replace roots.json")
      }
    } catch (e: Exception) {
      // The list still says the old place, which is still whole: use it, and drop the copy.
      new.deleteRecursively()
      return "not moved (the list of folders: ${e.message})"
    }
    old.deleteRecursively()
    return "moved ${gb(total)} from ${old.path} to ${new.path}"
  }

  private fun size(f: File): Long = if (f.isDirectory) (f.listFiles() ?: arrayOf()).sumOf { size(it) } else f.length()
  private fun gb(n: Long) = if (n >= (1L shl 30)) String.format("%.1f GB", n / 1073741824.0) else String.format("%d MB", n shr 20)

  companion object { const val LIBS = "37 Player Libraries" }
}
