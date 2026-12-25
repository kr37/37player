// The Android app's own player (the android branch), the Swift player's
// twin (ios/Sources/NativeAudio/NativeAudioPlugin.swift): the same calls
// from the shell, answered the same way, so the page's iOS player code
// (`iosNative…`, `window.__p37NativeAudio`) serves Android as it is.
//
// Why: Android pauses the page's web view, and with it its sound, when the
// phone locks or another screen (the file picker) covers the app; the
// page's clock ran on in silence (kr37's Pixel 6a, 18 Dec 2026). So, as on
// iOS, this is the page's main player all the time: it holds the playing
// playlist and is the only thing that moves from one item to the next.
//
//  - Media3's ExoPlayer, one item at a time, as the Swift player has it: a
//    track from its file; a silence as silent sound of its length
//    (SilenceMediaSource), so the player is playing through it and Android
//    keeps the app running with the screen locked; a stop as a long silence
//    held paused, which Play goes on past.
//  - A track's gain (the page's loudness and slider together, −96…+24 dB)
//    in a sound processor of its own (GainProcessor), so a quiet track is
//    turned up as well as down. Loud moments clip, as the page's do.
//  - A media service (P37Service, Media3's MediaSessionService) holds the
//    player: the notification and the lock screen's controls, and the
//    service in the foreground while it plays. Their buttons come here
//    through SessionPlayer, the same code as the page's buttons: Play goes
//    on past a stop, previous first goes back to an item's start, ±10 s.
//  - Audio focus: a call or another app's sound pauses (ExoPlayer's own
//    handling); headphones pulled out pause.
//  - What happened is kept in numbered lines for the page's playback log.
//
// Also here, for the shell: `openUrl` (a web page in the browser) and
// `signin` / `signinClose` (Google's sign-in in the browser: an app in the
// background on Android goes on running, so the shell's 127.0.0.1 address
// hears the answer); `saveAs` (a file the page made, by Android's Save to…
// screen); `chooseFolder` (Import → A folder, Android's folder picker) and
// `showFolder` (a library's folder in the Files app).
package com.player37.nativeaudio

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.IBinder
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import androidx.activity.result.ActivityResult
import android.os.Looper
import android.webkit.WebView
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.ForwardingPlayer
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.Timeline
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.DefaultAudioSink
import androidx.media3.exoplayer.source.ForwardingTimeline
import androidx.media3.exoplayer.source.MediaSource
import androidx.media3.exoplayer.source.SilenceMediaSource
import androidx.media3.exoplayer.source.WrappingMediaSource
import androidx.media3.session.MediaController
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import androidx.media3.session.SessionToken
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.PermissionState
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.common.util.concurrent.ListenableFuture
import java.io.File
import java.nio.ByteBuffer
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt

@InvokeArg
class NItem {
  lateinit var id: String
  lateinit var kind: String // "track", "silence" or "stop"
  var file: String? = null // a track's file (absolute)
  var title: String? = null
  var artist: String? = null
  var album: String? = null
  var seconds: Double? = null // a silence's length
  var db: Double? = null // a track's gain in dB
}

@InvokeArg
class PlayArgs {
  lateinit var items: Array<NItem>
  var index: Int = 0
  var position: Double = 0.0
  var playing: Boolean = false
}

@InvokeArg
class UpdateArgs {
  lateinit var items: Array<NItem>
  var index: Int = -1 // the item playing, in the new list (−1: not there)
}

@InvokeArg
class ValueArgs {
  var value: Double? = null
}

@InvokeArg
class UrlArgs {
  lateinit var url: String
}

@InvokeArg
class SaveArgs {
  var file: String = ""
  var name: String = ""
  var mime: String? = null
}

@InvokeArg
class BusyArgs {
  var text: String? = null
}

@InvokeArg
class PathArgs {
  var path: String = ""
}

@InvokeArg
class AskArgs {
  var ask: Boolean = false
}

@TauriPlugin(permissions = [
  Permission(strings = ["android.permission.READ_MEDIA_AUDIO"], alias = "audio"),
  Permission(strings = ["android.permission.READ_EXTERNAL_STORAGE"], alias = "storage"),
  Permission(strings = ["android.permission.ACCESS_LOCAL_NETWORK"], alias = "localNetwork"),
])
class NativeAudioPlugin(private val activity: Activity) : Plugin(activity) {
  private var signinWaiting: Invoke? = null

  override fun load(webView: WebView) {
    P37.main.post { P37.start(activity) }
  }

  // MARK: the page's calls (through the shell), on the main thread, where the player lives

  @Command
  fun play(invoke: Invoke) {
    val a = invoke.parseArgs(PlayArgs::class.java)
    P37.main.post {
      P37.start(activity)
      P37.connect()
      P37.play(a.items.toList(), a.index, a.position, a.playing)
      invoke.resolve()
    }
  }

  @Command
  fun update(invoke: Invoke) {
    val a = invoke.parseArgs(UpdateArgs::class.java)
    P37.main.post { P37.update(a.items.toList(), a.index); invoke.resolve() }
  }

  @Command
  fun state(invoke: Invoke) {
    val since = try { invoke.parseArgs(ValueArgs::class.java).value?.toInt() ?: 0 } catch (e: Exception) { 0 }
    P37.main.post { invoke.resolve(P37.stateNow(since)) }
  }

  private fun button(invoke: Invoke, f: () -> Unit) {
    P37.main.post {
      if (P37.ready()) f()
      invoke.resolve(P37.stateNow(Int.MAX_VALUE))
    }
  }

  @Command fun pause(invoke: Invoke) = button(invoke) { P37.pause() }
  @Command fun resume(invoke: Invoke) = button(invoke) { P37.connect(); P37.resume() }
  @Command fun next(invoke: Invoke) = button(invoke) { P37.step(1) }
  @Command fun previous(invoke: Invoke) = button(invoke) { P37.step(-1) }
  @Command fun release(invoke: Invoke) = button(invoke) { P37.release() }
  @Command fun halt(invoke: Invoke) = button(invoke) { P37.halt() }

  @Command
  fun seek(invoke: Invoke) {
    val to = try { invoke.parseArgs(ValueArgs::class.java).value ?: 0.0 } catch (e: Exception) { 0.0 }
    button(invoke) { P37.seek(to) }
  }

  // The page's view, drawn again after a resize: needed on iOS only.
  @Command fun relayout(invoke: Invoke) = invoke.resolve()

  // MARK: web pages and Google's sign-in, for the shell

  private fun browse(url: String): String? {
    val u = Uri.parse(url)
    if (u.scheme != "https") return "only https addresses"
    return try {
      activity.startActivity(Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      null
    } catch (e: Exception) {
      "no browser to open it in (${e.message})"
    }
  }

  @Command
  fun openUrl(invoke: Invoke) {
    val a = invoke.parseArgs(UrlArgs::class.java)
    P37.main.post { val e = browse(a.url); if (e == null) invoke.resolve() else invoke.reject(e) }
  }

  // Answers once signinClose has come (the shell heard the answer), or when
  // a second sign-in starts.
  @Command
  fun signin(invoke: Invoke) {
    val a = invoke.parseArgs(UrlArgs::class.java)
    P37.main.post {
      signinWaiting?.resolve()
      signinWaiting = null
      val e = browse(a.url)
      if (e != null) invoke.reject(e) else signinWaiting = invoke
    }
  }

  // The answer came: the app back in front (Android may refuse it from the
  // background; then the person comes back to it themselves).
  @Command
  fun signinClose(invoke: Invoke) {
    P37.main.post {
      signinWaiting?.resolve()
      signinWaiting = null
      try {
        activity.startActivity(Intent(activity, activity.javaClass).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_SINGLE_TOP))
      } catch (e: Exception) {}
      invoke.resolve()
    }
  }

  // A file the page made (an export, a log) put where the person says, by
  // Android's own Save to… screen (Downloads, a folder, Drive): the page
  // can't download in Tauri's web view, which has nothing to take a
  // download. The page has written the file into the app's outbox
  // (`file`, a path the shell checked); it's copied to what was picked,
  // and removed either way. Answers {saved, name} (name: what it's called
  // there), or {saved: false} if the person backed out.
  private var saving: SaveArgs? = null

  @Command
  fun saveAs(invoke: Invoke) {
    val a = invoke.parseArgs(SaveArgs::class.java)
    saving = a
    P37.main.post {
      try {
        val i = Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
          .setType(a.mime ?: "application/octet-stream").putExtra(Intent.EXTRA_TITLE, a.name)
        startActivityForResult(invoke, i, "savedAs")
      } catch (e: Exception) { File(a.file).delete(); invoke.reject("couldn't open the Save to screen: " + e.message) }
    }
  }

  @ActivityCallback
  fun savedAs(invoke: Invoke, result: ActivityResult) {
    val a = saving ?: return invoke.reject("nothing to save")
    saving = null
    val uri = result.data?.data
    if (result.resultCode != Activity.RESULT_OK || uri == null) {
      File(a.file).delete()
      invoke.resolve(JSObject().put("saved", false))
      return
    }
    Thread {
      try {
        val out = activity.contentResolver.openOutputStream(uri, "wt") ?: throw Exception("the place picked can't be written to")
        out.use { o -> File(a.file).inputStream().use { it.copyTo(o, 1 shl 20) } }
        var name = a.name
        try {
          activity.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) c.getString(0)?.let { name = it }
          }
        } catch (e: Exception) {}
        invoke.resolve(JSObject().put("saved", true).put("name", name))
      } catch (e: Exception) {
        invoke.reject("couldn't save it there: " + e.message)
      } finally { File(a.file).delete() }
    }.start()
  }

  // What 37 Player is busy with (an import, an export, converting, the
  // shared library's sending), or null when nothing: the page says so as its
  // operation bar changes. While busy, BusyService runs with a notification
  // saying what it's doing, so Android treats the app as in use and doesn't
  // freeze its page off screen (kr37's Pixel, 18 Dec 2026: an import waited
  // four minutes while he looked at folders in the Files app). The first
  // time, Android's question whether 37 Player may show notifications; the
  // service runs either way, its notification shown only if allowed.
  private var askedNotify = false

  @Command
  fun busy(invoke: Invoke) {
    val a = invoke.parseArgs(BusyArgs::class.java)
    P37.main.post {
      try {
        if (a.text != null && Build.VERSION.SDK_INT >= 33 && !askedNotify &&
            activity.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
          askedNotify = true
          activity.requestPermissions(arrayOf("android.permission.POST_NOTIFICATIONS"), 3701)
        }
        BusyService.say(activity, a.text)
        invoke.resolve()
      } catch (e: Exception) {
        android.util.Log.i("p37", "busy: $e")
        invoke.reject("couldn't say it: " + e.message)
      }
    }
  }

  // The local network (shell 2.13.0), for the Wi-Fi share: recordings pass
  // straight between a library's devices on one Wi-Fi, by the page's WebRTC.
  // Android 17 keeps an app built for it (targetSdk 37) off the local
  // network, its web view too, until the person allows
  // ACCESS_LOCAL_NETWORK (the Nearby devices group); before Android 17
  // there is nothing to ask. Answers {state}: "none" (nothing to ask
  // here), "granted", "denied" (refused: Android won't ask again by
  // itself; Settings › Apps › PujaPlayer › Permissions), or "ask" (not
  // asked yet, or refused once). With `ask`, Android's question is put
  // first when the answer isn't yes already; the page asks so only where
  // a connection to another device is about to be tried.
  private fun localNetworkState(): String {
    if (Build.VERSION.SDK_INT < 37) return "none"
    return when (getPermissionState("localNetwork")) {
      PermissionState.GRANTED -> "granted"
      PermissionState.DENIED -> "denied"
      else -> "ask"
    }
  }

  @Command
  fun localNetwork(invoke: Invoke) {
    val ask = try { invoke.parseArgs(AskArgs::class.java).ask } catch (e: Exception) { false }
    P37.main.post {
      try {
        val st = localNetworkState()
        android.util.Log.i("p37", "localNetwork: $st (ask $ask)")
        if (!ask || st == "none" || st == "granted") invoke.resolve(JSObject().put("state", st))
        else requestPermissionForAlias("localNetwork", invoke, "localNetworkAnswered")
      } catch (e: Throwable) {
        android.util.Log.i("p37", "localNetwork failed: $e")
        invoke.reject("couldn't ask about the local network: " + e.message)
      }
    }
  }

  @PermissionCallback
  fun localNetworkAnswered(invoke: Invoke) {
    val st = localNetworkState()
    android.util.Log.i("p37", "localNetwork: answered, $st")
    invoke.resolve(JSObject().put("state", st))
  }

  // Import → A folder: Android's folder picker, then the folder's path, so
  // the shell reads it as on a computer and the page copies its recordings
  // in (as on an iPad). Reading the person's folders by path needs "Music
  // and audio" (Android 13 on; before, storage), asked the first time;
  // with it, a folder shows its recordings and folders. Answers {path}, or
  // {} if the person backed out.
  private fun readAlias() = if (Build.VERSION.SDK_INT >= 33) "audio" else "storage"

  @Command
  fun chooseFolder(invoke: Invoke) {
    P37.main.post {
      try {
        val st = getPermissionState(readAlias())
        android.util.Log.i("p37", "chooseFolder: ${readAlias()} is $st")
        if (st == PermissionState.GRANTED) pickTree(invoke)
        else requestPermissionForAlias(readAlias(), invoke, "readAnswered")
      } catch (e: Throwable) {
        android.util.Log.i("p37", "chooseFolder failed: $e")
        invoke.reject("couldn't open the folder picker: " + e.message)
      }
    }
  }

  @PermissionCallback
  fun readAnswered(invoke: Invoke) {
    android.util.Log.i("p37", "chooseFolder: answered, ${readAlias()} is ${getPermissionState(readAlias())}")
    if (getPermissionState(readAlias()) == PermissionState.GRANTED) pickTree(invoke)
    else invoke.reject("PujaPlayer needs to be allowed Music and audio to read a folder. You can allow it in Settings › Apps › PujaPlayer › Permissions.")
  }

  private fun pickTree(invoke: Invoke) {
    try { startActivityForResult(invoke, Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), "treePicked") }
    catch (e: Exception) { invoke.reject("couldn't open the folder picker: " + e.message) }
  }

  @ActivityCallback
  fun treePicked(invoke: Invoke, result: ActivityResult) {
    val uri = result.data?.data
    if (result.resultCode != Activity.RESULT_OK || uri == null) { invoke.resolve(JSObject()); return }
    val path = treePath(uri)
    if (path == null || !File(path).isDirectory) {
      invoke.reject("That place can't be read as a folder. Choose a folder on the phone's own storage or its SD card.")
      return
    }
    invoke.resolve(JSObject().put("path", path))
  }

  // "primary:Music/Talks" → the phone's storage's Music/Talks; "1A2B-3C4D:Talks" → that SD card's.
  private fun treePath(uri: Uri): String? {
    val id = try { DocumentsContract.getTreeDocumentId(uri) } catch (e: Exception) { return null }
    if (id.startsWith("raw:")) return id.removePrefix("raw:")
    if (uri.authority != "com.android.externalstorage.documents") return null
    val colon = id.indexOf(':')
    if (colon < 0) return null
    val vol = id.substring(0, colon); val rel = id.substring(colon + 1)
    val base = if (vol == "primary") Environment.getExternalStorageDirectory().absolutePath else "/storage/$vol"
    return if (rel.isEmpty()) base else "$base/$rel"
  }

  // Settings → Library → Library folder → Show: the folder in Android's
  // Files app (the libraries are in Android › media › com.pujaplayer.app,
  // which it shows).
  @Command
  fun showFolder(invoke: Invoke) {
    val a = invoke.parseArgs(PathArgs::class.java)
    P37.main.post {
      val root = Environment.getExternalStorageDirectory().absolutePath
      val p = a.path.trimEnd('/')
      val docId = when {
        p == root -> "primary:"
        p.startsWith("$root/") -> "primary:" + p.removePrefix("$root/")
        p.startsWith("/storage/") -> p.removePrefix("/storage/").let { r -> r.substringBefore('/') + ":" + r.substringAfter('/', "") }
        else -> null
      }
      if (docId == null) { invoke.reject("that folder isn't on the phone's storage"); return@post }
      val uri = DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", docId)
      // (No FLAG_GRANT_READ_URI_PERMISSION: the app has no access to that
      // address to pass on, and asking for it made Android refuse to open it.)
      val view = Intent(Intent.ACTION_VIEW).setDataAndType(uri, DocumentsContract.Document.MIME_TYPE_DIR)
      var why = ""
      // Android's own Files app first (no question which app, when another
      // file manager also offers, as Solid Explorer did on kr37's Pixel); any app after.
      for (pkg in listOf("com.google.android.documentsui", "com.android.documentsui", null)) {
        try { activity.startActivity(Intent(view).apply { if (pkg != null) setPackage(pkg) }); invoke.resolve(); return@post }
        catch (e: Exception) { if (why.isEmpty()) why = e.toString() }
      }
      android.util.Log.i("p37", "showFolder: $why")
      invoke.reject("no app here can show a folder")
    }
  }
}

// The player: one for the app, kept while the app's process lives (the page
// and its activity can come and go), touched only on the main thread.
@OptIn(UnstableApi::class)
object P37 {
  val main = Handler(Looper.getMainLooper())
  private var ctx: Context? = null
  lateinit var exo: ExoPlayer
  lateinit var sessionPlayer: Player
  private val gain = GainProcessor()
  private var controller: ListenableFuture<MediaController>? = null
  private var items: List<NItem> = emptyList()
  private var index = 0
  private var cur: NItem? = null
  private var has = false
  private var atEnd = false
  private var failedId: String? = null
  private val log = ArrayDeque<Pair<Int, String>>()
  private var logSeq = 0
  private val clock = SimpleDateFormat("HH:mm:ss", Locale.ROOT)

  fun ready() = ctx != null && has

  fun start(c: Context) {
    if (ctx != null) return
    val app = c.applicationContext
    ctx = app
    val renderers = object : DefaultRenderersFactory(app) {
      override fun buildAudioSink(context: Context, enableFloatOutput: Boolean, enableAudioTrackPlaybackParams: Boolean): AudioSink =
        DefaultAudioSink.Builder(context).setAudioProcessors(arrayOf<AudioProcessor>(gain)).build()
    }
    val attrs = AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build()
    exo = ExoPlayer.Builder(app, renderers)
      .setAudioAttributes(attrs, true) // a call or another app's sound pauses
      .setHandleAudioBecomingNoisy(true) // headphones pulled out pause
      .setWakeMode(C.WAKE_MODE_LOCAL)
      .setSeekBackIncrementMs(10_000)
      .setSeekForwardIncrementMs(10_000)
      .build()
    exo.addListener(object : Player.Listener {
      override fun onPlaybackStateChanged(state: Int) {
        if (state == Player.STATE_ENDED && has && !atEnd) {
          if (cur?.kind == "silence") note("silence over")
          go(index + 1, play = true)
        }
      }
      override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
        when (reason) {
          Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_FOCUS_LOSS -> note("interrupted (a call, another app's sound…)" + if (playWhenReady) "" else ": paused")
          Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_BECOMING_NOISY -> note("headphones or speaker gone: paused")
        }
      }
      override fun onPlaybackSuppressionReasonChanged(reason: Int) {
        if (reason == Player.PLAYBACK_SUPPRESSION_REASON_TRANSIENT_AUDIO_FOCUS_LOSS) note("interrupted for a moment (a call, an alarm…)")
        else if (reason == Player.PLAYBACK_SUPPRESSION_REASON_NONE && exo.playWhenReady && has) note("interruption over: playing on")
      }
      override fun onPlayerError(error: PlaybackException) {
        val it = cur ?: return
        note("“${it.title ?: "?"}” wouldn't play (${error.errorCodeName}): passed by")
        failedId = it.id
        val keep = exo.playWhenReady
        main.post { go(index + 1, play = keep) }
      }
    })
    sessionPlayer = SessionPlayer(exo)
  }

  // The media service, started by a controller's connection to it (Media3
  // then keeps it in the foreground while something plays).
  fun connect() {
    val c = ctx ?: return
    if (controller != null) return
    controller = MediaController.Builder(c, SessionToken(c, ComponentName(c, P37Service::class.java))).buildAsync()
  }

  fun play(list: List<NItem>, i: Int, position: Double, playing: Boolean) {
    items = list
    has = true
    val it = list.getOrNull(i)
    note("given ${list.size} items: ${if (playing) "play" else "queue"} ${name(it)}${if (position > 0.5) " at ${position.toInt()} s" else ""}")
    go(i, at = position, play = playing)
  }

  fun update(list: List<NItem>, i: Int) {
    if (!has) return
    val was = cur
    items = list
    if (was != null && i >= 0 && i < list.size && list[i].id == was.id) {
      index = i
      val n = list[i]
      if (was.kind == "track" && n.db != was.db) gain.setDb(n.db)
      if (n.kind == was.kind && n.file == was.file) cur = n // its title and gain as they are now
      // (A silence's new length counts from the next time it plays: its sound was made with the old.)
    } else if (was != null && list.indexOfFirst { x -> x.id == was.id } >= 0) {
      index = list.indexOfFirst { x -> x.id == was.id }
    } else {
      // What plays isn't on the list any more: it finishes, then the list goes on from where it was.
      index = min(max(index, 0), list.size) - 1
    }
  }

  fun stateNow(since: Int): JSObject {
    val o = JSObject()
    val c = cur
    o.put("has", has)
    o.put("id", c?.id)
    o.put("kind", c?.kind)
    o.put("index", index)
    o.put("position", position())
    o.put("duration", duration())
    o.put("playing", playing())
    o.put("atEnd", atEnd)
    o.put("failed", failedId)
    o.put("active", has)
    o.put("logTo", logSeq)
    val lines = JSArray()
    if (since != Int.MAX_VALUE) for ((n, s) in log) if (n > since) lines.put(s)
    o.put("log", lines)
    return o
  }

  private fun playing() = ctx != null && has && !atEnd && cur?.kind != "stop" && exo.playWhenReady

  private fun name(it: NItem?): String = when {
    it == null -> "nothing"
    it.kind == "track" -> "“${it.title ?: "?"}”"
    it.kind == "silence" -> "a silence of ${(it.seconds ?: 0.0).toInt()} s"
    else -> "the stop “${it.title ?: "Stop"}”"
  }

  private fun position(): Double {
    val c = cur ?: return 0.0
    if (atEnd || ctx == null) return 0.0
    return when (c.kind) {
      "track" -> max(0L, exo.currentPosition) / 1000.0
      "silence" -> min(max(0L, exo.currentPosition) / 1000.0, c.seconds ?: 0.0)
      else -> 0.0
    }
  }

  private fun duration(): Double {
    val c = cur ?: return 0.0
    return when (c.kind) {
      "track" -> if (ctx != null && exo.duration != C.TIME_UNSET) exo.duration / 1000.0 else 0.0
      "silence" -> c.seconds ?: 0.0
      else -> 0.0
    }
  }

  private fun meta(it: NItem, fallback: String): MediaMetadata {
    val b = MediaMetadata.Builder().setTitle(it.title ?: fallback)
    if (!it.artist.isNullOrEmpty()) b.setArtist(it.artist)
    if (!it.album.isNullOrEmpty()) b.setAlbumTitle(it.album)
    return b.build()
  }

  // Silent sound of `us` microseconds, shown as the item.
  private fun silence(it: NItem, us: Long, fallback: String): MediaSource =
    Titled(SilenceMediaSource.Factory().setDurationUs(max(1000L, us)).createMediaSource(),
      MediaItem.Builder().setMediaId(it.id).setMediaMetadata(meta(it, fallback)).build())

  // Item i, `at` seconds in, playing or waiting.
  private fun go(i: Int, at: Double = 0.0, play: Boolean) {
    if (i >= items.size) {
      atEnd = true
      index = max(0, items.size - 1)
      cur = items.lastOrNull()
      exo.playWhenReady = false
      note("end of the playlist")
      return
    }
    atEnd = false
    index = max(0, i)
    val it = items[index]
    cur = it
    val ms = (max(0.0, at) * 1000).toLong()
    when (it.kind) {
      "track" -> {
        val path = it.file
        if (path == null || !File(path).isFile) {
          note("“${it.title ?: "?"}” has no recording here: passed by")
          failedId = it.id
          main.post { go(index + 1, play = play) }
          return
        }
        gain.setDb(it.db)
        exo.setMediaItem(MediaItem.Builder().setMediaId(it.id).setUri(Uri.fromFile(File(path))).setMediaMetadata(meta(it, "?")).build(), ms)
        exo.prepare()
        exo.playWhenReady = play
        val db = it.db ?: 0.0
        note("${if (play) "start" else "queued"} “${it.title ?: "?"}”${if (at > 0.5) " at ${at.toInt()} s" else ""}${if (kotlin.math.abs(db) > 0.05) String.format(Locale.ROOT, ", %+.1f dB", db) else ""}")
      }
      "silence" -> {
        gain.setDb(0.0)
        exo.setMediaSource(silence(it, ((it.seconds ?: 0.0) * 1_000_000).toLong(), "Silence"), ms)
        exo.prepare()
        exo.playWhenReady = play
        note("${if (play) "start" else "queued"} a silence of ${(it.seconds ?: 0.0).toInt()} s")
      }
      else -> {
        // A stop: held, paused, until Play (here, the page's, or the lock screen's) goes on past it.
        gain.setDb(0.0)
        exo.setMediaSource(silence(it, 24L * 3600 * 1_000_000, "Stop"), 0)
        exo.prepare()
        exo.playWhenReady = false
        note("at the stop “${it.title ?: "Stop"}”: waits for Play")
      }
    }
  }

  fun resume() {
    val c = cur ?: return
    if (!has || atEnd) return
    if (c.kind == "stop") { go(index + 1, play = true); return } // Play goes on past a stop
    if (exo.playbackState == Player.STATE_IDLE) exo.prepare()
    exo.playWhenReady = true
  }

  fun pause() {
    if (!has) return
    exo.playWhenReady = false
  }

  fun seek(to: Double) {
    val c = cur ?: return
    if (!has || atEnd) return
    if (c.kind == "stop") return
    val d = duration()
    if (d > 0 && to >= d - 0.05) { go(index + 1, play = true); return }
    exo.seekTo((max(0.0, to) * 1000).toLong())
  }

  fun step(dir: Int) {
    if (!has) return
    if (dir < 0 && cur?.kind != "stop" && position() > 0.5 && !atEnd) { seek(0.0); return }
    val keep = playing()
    if (atEnd) { go(items.size - 1, play = false); return }
    go(max(0, index + dir), play = keep)
  }

  // A player of the page's own (a preview) plays: this one pauses where it was.
  fun release() {
    if (playing()) note("paused for a player of the page's own")
    pause()
  }

  fun halt() {
    exo.stop()
    exo.clearMediaItems()
    has = false
    cur = null
    items = emptyList()
    atEnd = false
  }

  // The lock screen's and the notification's buttons, and a headset's.
  fun fromOutside(what: String, f: () -> Unit) {
    note(what)
    f()
  }

  fun position10(dir: Int) = seek(max(0.0, position() + 10.0 * dir))

  fun note(s: String) {
    logSeq += 1
    log.addLast(Pair(logSeq, clock.format(Date()) + " " + s))
    while (log.size > 300) log.removeFirst()
  }

  fun isPlaying() = playing()
}

// The player as the media session sees it: its buttons go to P37, as the
// page's do; next and previous are always there (one item at a time is all
// ExoPlayer holds).
@OptIn(UnstableApi::class)
class SessionPlayer(p: Player) : ForwardingPlayer(p) {
  private val extra = Player.Commands.Builder().addAll(
    Player.COMMAND_PLAY_PAUSE, Player.COMMAND_SEEK_TO_NEXT, Player.COMMAND_SEEK_TO_PREVIOUS,
    Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM, Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM,
    Player.COMMAND_SEEK_BACK, Player.COMMAND_SEEK_FORWARD, Player.COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM).build()

  override fun getAvailableCommands(): Player.Commands = super.getAvailableCommands().buildUpon().addAll(extra).build()
  override fun isCommandAvailable(command: Int): Boolean = extra.contains(command) || super.isCommandAvailable(command)
  override fun hasNextMediaItem() = true
  override fun hasPreviousMediaItem() = true

  override fun play() = P37.fromOutside("lock screen: play" + if (P37.isPlaying()) " (already playing: ignored)" else "") { if (!P37.isPlaying()) P37.resume() }
  override fun pause() = P37.fromOutside("lock screen: pause") { P37.pause() }
  override fun setPlayWhenReady(playWhenReady: Boolean) { if (playWhenReady) play() else pause() }
  override fun seekToNext() = P37.fromOutside("lock screen: next") { P37.step(1) }
  override fun seekToNextMediaItem() = seekToNext()
  override fun seekToPrevious() = P37.fromOutside("lock screen: previous") { P37.step(-1) }
  override fun seekToPreviousMediaItem() = seekToPrevious()
  override fun seekForward() = P37.fromOutside("lock screen: forward 10 s") { P37.position10(1) }
  override fun seekBack() = P37.fromOutside("lock screen: back 10 s") { P37.position10(-1) }
  override fun seekTo(positionMs: Long) = P37.fromOutside("lock screen: moved to ${positionMs / 1000} s") { P37.seek(positionMs / 1000.0) }
  override fun seekTo(mediaItemIndex: Int, positionMs: Long) = seekTo(positionMs)
  override fun seekToDefaultPosition() {} // (Play at the playlist's end asks this first: nothing to do)
  override fun prepare() { if (wrappedPlayer.playbackState == Player.STATE_IDLE) super.prepare() }
  override fun stop() = pause()
}

// The media service: the session (notification, lock screen) around the player.
@OptIn(UnstableApi::class)
class P37Service : MediaSessionService() {
  private var session: MediaSession? = null

  override fun onCreate() {
    super.onCreate()
    P37.start(this)
    val b = MediaSession.Builder(this, P37.sessionPlayer)
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      b.setSessionActivity(PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
    }
    session = b.build()
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session

  override fun onDestroy() {
    session?.release()
    session = null
    super.onDestroy()
  }
}

// A source shown as the given item (a silence's or a stop's title on the lock screen).
@OptIn(UnstableApi::class)
class Titled(child: MediaSource, private val item: MediaItem) : WrappingMediaSource(child) {
  override fun getMediaItem(): MediaItem = item
  override fun onChildSourceInfoRefreshed(newTimeline: Timeline) {
    refreshSourceInfo(object : ForwardingTimeline(newTimeline) {
      override fun getWindow(windowIndex: Int, window: Timeline.Window, defaultPositionProjectionUs: Long): Timeline.Window {
        super.getWindow(windowIndex, window, defaultPositionProjectionUs)
        window.mediaItem = item
        return window
      }
    })
  }
}

// A track's gain, −96…+24 dB, on 16-bit or float sound.
@OptIn(UnstableApi::class)
class GainProcessor : BaseAudioProcessor() {
  @Volatile private var factor = 1f

  fun setDb(db: Double?) {
    factor = 10.0.pow(max(-96.0, min(24.0, db ?: 0.0)) / 20.0).toFloat()
  }

  override fun onConfigure(inputAudioFormat: AudioProcessor.AudioFormat): AudioProcessor.AudioFormat {
    if (inputAudioFormat.encoding != C.ENCODING_PCM_16BIT && inputAudioFormat.encoding != C.ENCODING_PCM_FLOAT) {
      throw AudioProcessor.UnhandledAudioFormatException(inputAudioFormat)
    }
    return inputAudioFormat
  }

  override fun queueInput(inputBuffer: ByteBuffer) {
    val n = inputBuffer.remaining()
    if (n == 0) return
    val out = replaceOutputBuffer(n)
    val g = factor
    if (inputAudioFormat.encoding == C.ENCODING_PCM_16BIT) {
      while (inputBuffer.remaining() >= 2) out.putShort((inputBuffer.short * g).roundToInt().coerceIn(-32768, 32767).toShort())
    } else {
      while (inputBuffer.remaining() >= 4) out.putFloat((inputBuffer.float * g).coerceIn(-1f, 1f))
    }
    inputBuffer.position(inputBuffer.limit())
    out.flip()
  }
}

// Keeps 37 Player going while it's busy off screen (the plugin's `busy`): a
// foreground service with a quiet notification, "37 Player" and what it's
// doing ("Importing 3 of 40…"), which opens the app when touched. Started
// when the page says it's busy, its words changed as they change, stopped
// when it says it's done. Android doesn't let an app off screen start one,
// so work that begins off screen (the shared library's sending) goes
// without it (logged).
class BusyService : Service() {
  companion object {
    private const val ID = 3702
    private const val CHANNEL = "p37-busy"
    @Volatile private var running = false
    @Volatile var text: String? = null
    // Told when busy starts or ends (MainActivity: the page kept shown off
    // screen while busy).
    @Volatile var onChange: ((Boolean) -> Unit)? = null

    fun say(ctx: Context, what: String?) {
      val was = text != null
      text = what
      if (was != (what != null)) try { onChange?.invoke(what != null) } catch (e: Exception) {}
      if (what == null) {
        if (running) ctx.stopService(Intent(ctx, BusyService::class.java))
        return
      }
      if (running) { notifyNow(ctx); return }
      try { ctx.startForegroundService(Intent(ctx, BusyService::class.java)) }
      catch (e: Exception) { android.util.Log.i("p37", "busy: not started ($e)") }
    }

    private fun build(ctx: Context): Notification {
      val nm = ctx.getSystemService(NotificationManager::class.java)
      if (nm.getNotificationChannel(CHANNEL) == null)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Importing and other work", NotificationManager.IMPORTANCE_LOW))
      val open = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)
      val pi = open?.let { PendingIntent.getActivity(ctx, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT) }
      return Notification.Builder(ctx, CHANNEL)
        .setSmallIcon(R.drawable.ic_p37_notify) // one colour: Android draws only its shape
        .setContentTitle("PujaPlayer")
        .setContentText(text ?: "")
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setContentIntent(pi)
        .build()
    }

    private fun notifyNow(ctx: Context) {
      try { ctx.getSystemService(NotificationManager::class.java).notify(ID, build(ctx)) } catch (e: Exception) {}
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    running = true
    try {
      if (Build.VERSION.SDK_INT >= 29) startForeground(ID, build(this), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
      else startForeground(ID, build(this))
    } catch (e: Exception) { android.util.Log.i("p37", "busy: $e"); running = false; stopSelf() }
    if (text == null) stopSelf()
    return START_NOT_STICKY
  }

  // Android 15 on: a data-sync service's time is up after 6 hours in a day.
  override fun onTimeout(startId: Int, fgsType: Int) { stopSelf() }

  override fun onDestroy() { running = false; super.onDestroy() }
}
