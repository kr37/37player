// The iOS app's own player (the ios branch, a bare test on an iPad).
//
// Why: a page in WKWebView is suspended once the app is off screen with
// nothing of WebKit's playing, so its clocks (a silence's time, the move to
// the next item, a stop's lock-screen Play) can't be relied on with the
// screen locked. This player holds the whole rest of the session instead:
// when the page leaves the screen in the middle of one, it hands over the
// playlist from the item playing (tracks as files, silences with their
// length, stops), where it was and whether it was playing (`play`); when
// the page is back it takes it back (`take`), and this lets go.
//
//  - The app's audio session is .playback (Background Modes → Audio in
//    Info.plist), so playing goes on with the screen locked.
//  - A track: AVPlayer on its file; its end moves on to the next item.
//  - A silence: a silent recording loops in the same player (so the app
//    keeps playing, and the lock screen keeps it) while a clock times the
//    silence in real time; its end moves on.
//  - A stop: nothing plays; the lock screen shows the stop, paused, and its
//    Play goes on past it. As in the page, play only plays and pause only
//    pauses (they never toggle; the headset's toggle does).
//  - Next and previous move by item, keeping playing or paused; previous
//    first goes back to the start of a track that's past its first moment.
//  - An interruption (a call, an alarm) pauses; when it ends with "should
//    resume", playing goes on.
//  - What happened is kept in a few lines for the page's playback log
//    (returned by `take`).
//  - iOS refuses to start an app's audio session once the app is in the
//    background ("Session activation failed", the first try on kr37's
//    iPad, 16 Dec 2026), unless the app is already playing. So the page
//    calls `play` while its own sound still plays, and stops it only once
//    this has started; if the session can't start, `play` fails and the
//    page plays on as before. `take` lets the session go, so WebKit's
//    player has the sound to itself again.
//
// Also here, for the shell: `openUrl` (a web page in Safari) and `signin`
// / `signinClose` (Google's sign-in in Apple's sheet for it,
// ASWebAuthenticationSession: the app stays in front, so the shell's
// one-time 127.0.0.1 address can hear the answer, as on a computer).
import AuthenticationServices
import AVFoundation
import MediaPlayer
import Tauri
import UIKit
import WebKit

struct NativeItem: Decodable {
  let id: String
  let kind: String  // "track", "silence" or "stop"
  let file: String?  // a track's file (absolute)
  let title: String?
  let artist: String?
  let album: String?
  let seconds: Double?  // a silence's length
  let volume: Float?  // a track's volume, 0...1
}

struct PlayArgs: Decodable {
  let items: [NativeItem]
  let index: Int
  let position: Double
  let playing: Bool
}

struct NativeState: Encodable {
  let has: Bool  // this player held the session
  let id: String?  // the item it's at (nil: the playlist ended)
  let kind: String?
  let position: Double  // seconds into the track or silence
  let playing: Bool
  let log: [String]
}

class NativeAudioPlugin: Plugin {
  private let player = AVPlayer()
  private var items: [NativeItem] = []
  private var index = 0
  private var has = false
  private var playing = false
  private var ended = false
  // A silence: time before the present run, and when the present run began.
  private var silenceDone: Double = 0
  private var silenceSince: Date?
  private var clock: Timer?
  private var itemObservers: [NSObjectProtocol] = []
  private var statusWatch: NSKeyValueObservation?
  private var log: [String] = []
  private var commandsOn = false

  override func load(webview: WKWebView) {
    NotificationCenter.default.addObserver(
      self, selector: #selector(interrupted(_:)),
      name: AVAudioSession.interruptionNotification, object: AVAudioSession.sharedInstance())
  }

  // MARK: the page's calls (through the shell)

  @objc public func play(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(PlayArgs.self)
    DispatchQueue.main.async {
      self.items = args.items
      self.has = true
      self.ended = false
      self.log = []
      self.note(
        "given \(args.items.count) items, from item \(args.index + 1) at \(Int(args.position)) s, \(args.playing ? "playing" : "paused")"
      )
      if let e = self.sessionOn() {
        self.has = false
        invoke.reject("the app's audio session wouldn't start: \(e)")
        return
      }
      self.commands(on: true)
      self.start(args.index, at: args.position, play: args.playing)
      invoke.resolve()
    }
  }

  @objc public func take(_ invoke: Invoke) throws {
    DispatchQueue.main.async {
      let st = self.state()
      if self.has {
        self.note("given back to the page")
        self.halt()
        self.player.replaceCurrentItem(with: nil)
        self.has = false
        self.playing = false
        self.commands(on: false)
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
        // The page's own player has the sound again.
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
      }
      let out = NativeState(
        has: st.has, id: st.id, kind: st.kind, position: st.position, playing: st.playing, log: self.log)
      self.log = []
      invoke.resolve(out)
    }
  }

  @objc public func state(_ invoke: Invoke) throws {
    DispatchQueue.main.async { invoke.resolve(self.state()) }
  }

  // MARK: playing

  private var current: NativeItem? { index >= 0 && index < items.count ? items[index] : nil }

  private func state() -> NativeState {
    guard has, !ended, let it = current else {
      return NativeState(has: has, id: nil, kind: nil, position: 0, playing: false, log: log)
    }
    return NativeState(
      has: true, id: it.id, kind: it.kind, position: position(), playing: playing, log: log)
  }

  private func position() -> Double {
    guard let it = current else { return 0 }
    if it.kind == "silence" { return silenceElapsed() }
    if it.kind == "track" {
      let t = player.currentTime().seconds
      return t.isFinite ? t : 0
    }
    return 0
  }

  private func silenceElapsed() -> Double {
    silenceDone + (silenceSince.map { Date().timeIntervalSince($0) } ?? 0)
  }

  // Stops what plays (the player, a silence's clock) without changing the item.
  private func halt() {
    clock?.invalidate()
    clock = nil
    if let s = silenceSince {
      silenceDone += Date().timeIntervalSince(s)
      silenceSince = nil
    }
    player.pause()
  }

  private func start(_ i: Int, at position: Double, play: Bool) {
    halt()
    for o in itemObservers { NotificationCenter.default.removeObserver(o) }
    itemObservers = []
    statusWatch = nil
    guard i >= 0, i < items.count else {
      index = items.count
      ended = true
      playing = false
      player.replaceCurrentItem(with: nil)
      note("end of the playlist")
      nowPlaying()
      return
    }
    index = i
    ended = false
    let it = items[i]
    switch it.kind {
    case "track":
      guard let f = it.file, FileManager.default.fileExists(atPath: f) else {
        note("“\(it.title ?? "?")” has no recording here: passed by")
        start(i + 1, at: 0, play: play)
        return
      }
      let item = AVPlayerItem(url: URL(fileURLWithPath: f))
      watch(item, silent: false)
      player.replaceCurrentItem(with: item)
      player.volume = min(max(it.volume ?? 1, 0), 1)
      if position > 0 {
        player.seek(to: CMTime(seconds: position, preferredTimescale: 1000), toleranceBefore: .zero, toleranceAfter: .zero)
      }
      playing = play
      if play { player.play() }
      note("\(play ? "start" : "queued") “\(it.title ?? "?")”\(position > 0 ? " at \(Int(position)) s" : "")")
    case "silence":
      let item = AVPlayerItem(url: silentFile())
      watch(item, silent: true)
      player.replaceCurrentItem(with: item)
      player.volume = 0
      silenceDone = position
      silenceSince = nil
      playing = play
      note("silence of \(Int(it.seconds ?? 0)) s\(play ? "" : ", paused")")
      if play { runSilence() }
    default:  // a stop
      player.replaceCurrentItem(with: nil)
      playing = false
      note("at a stop (“\(it.title ?? "Stop")”): waits for Play")
    }
    nowPlaying()
  }

  private func watch(_ item: AVPlayerItem, silent: Bool) {
    let nc = NotificationCenter.default
    itemObservers.append(
      nc.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: item, queue: .main) { [weak self] _ in
        guard let self = self else { return }
        if silent {
          // The silent recording loops for as long as the silence lasts.
          self.player.seek(to: .zero)
          if self.silenceSince != nil { self.player.play() }
        } else {
          self.start(self.index + 1, at: 0, play: true)
        }
      })
    itemObservers.append(
      nc.addObserver(forName: .AVPlayerItemFailedToPlayToEndTime, object: item, queue: .main) { [weak self] n in
        guard let self = self else { return }
        let e = (n.userInfo?[AVPlayerItemFailedToPlayToEndTimeErrorKey] as? Error)?.localizedDescription ?? "?"
        self.note("stopped part-way (\(e)): next item")
        self.start(self.index + 1, at: 0, play: true)
      })
    statusWatch = item.observe(\.status) { [weak self] it, _ in
      DispatchQueue.main.async {
        guard let self = self, self.player.currentItem === it else { return }
        if it.status == .failed {
          self.note("wouldn't play (\(it.error?.localizedDescription ?? "?")): next item")
          if !silent { self.start(self.index + 1, at: 0, play: self.playing) }
        } else if it.status == .readyToPlay {
          self.nowPlaying()  // its duration is known now
        }
      }
    }
  }

  private func runSilence() {
    guard let it = current, it.kind == "silence" else { return }
    silenceSince = Date()
    player.play()
    clock?.invalidate()
    clock = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
      guard let self = self, let it = self.current, it.kind == "silence" else { return }
      if self.silenceElapsed() >= (it.seconds ?? 0) { self.start(self.index + 1, at: 0, play: true) }
    }
  }

  // 10 s of silence, 8 kHz 8-bit mono (128 is silence), made once.
  private func silentFile() -> URL {
    let url = URL(fileURLWithPath: NSTemporaryDirectory()).appendingPathComponent("p37-silence.wav")
    if FileManager.default.fileExists(atPath: url.path) { return url }
    let n = 80000
    var d = Data()
    func u32(_ v: UInt32) { var x = v.littleEndian; d.append(Data(bytes: &x, count: 4)) }
    func u16(_ v: UInt16) { var x = v.littleEndian; d.append(Data(bytes: &x, count: 2)) }
    d.append("RIFF".data(using: .ascii)!); u32(UInt32(36 + n)); d.append("WAVEfmt ".data(using: .ascii)!)
    u32(16); u16(1); u16(1); u32(8000); u32(8000); u16(1); u16(8)
    d.append("data".data(using: .ascii)!); u32(UInt32(n))
    d.append(Data(repeating: 128, count: n))
    try? d.write(to: url)
    return url
  }

  private func resume() {
    guard has, let it = current, !ended else { return }
    _ = sessionOn()
    switch it.kind {
    case "stop": start(index + 1, at: 0, play: true)  // Play goes on past a stop
    case "silence":
      if silenceSince == nil { playing = true; runSilence() }
    default:
      playing = true
      player.play()
    }
    nowPlaying()
  }

  private func pause() {
    guard has else { return }
    halt()
    playing = false
    nowPlaying()
  }

  // Nil when the session is on; otherwise what went wrong, with its code
  // (as four letters, the way Apple's codes are written: "!pla" is "not
  // allowed to start playing in the background").
  private func sessionOn() -> String? {
    do {
      try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
      try AVAudioSession.sharedInstance().setActive(true)
      return nil
    } catch {
      let code = (error as NSError).code
      let u = UInt32(truncatingIfNeeded: code)
      let four = String(bytes: [UInt8(u >> 24 & 255), UInt8(u >> 16 & 255), UInt8(u >> 8 & 255), UInt8(u & 255)], encoding: .ascii) ?? "?"
      let e = "\(error.localizedDescription) (\(code), '\(four)')"
      note("audio session: \(e)")
      return e
    }
  }

  @objc private func interrupted(_ n: Notification) {
    guard has, let raw = n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
      let type = AVAudioSession.InterruptionType(rawValue: raw)
    else { return }
    DispatchQueue.main.async {
      if type == .began {
        let was = self.playing
        self.halt()
        self.playing = was  // still wanted when it ends
        self.note("interrupted (a call, an alarm…)")
        self.nowPlaying()
      } else {
        let opts = (n.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt).map {
          AVAudioSession.InterruptionOptions(rawValue: $0)
        }
        if self.playing, opts?.contains(.shouldResume) == true {
          self.note("interruption over: playing on")
          self.playing = false
          self.resume()
        } else {
          self.playing = false
          self.note("interruption over: stays paused")
          self.nowPlaying()
        }
      }
    }
  }

  // MARK: web pages and Google's sign-in, for the shell

  private var auth: ASWebAuthenticationSession?

  @objc public func openUrl(_ invoke: Invoke) throws {
    struct Args: Decodable { let url: String }
    let args = try invoke.parseArgs(Args.self)
    guard let u = URL(string: args.url), u.scheme == "https" else { invoke.reject("only https addresses"); return }
    DispatchQueue.main.async { UIApplication.shared.open(u); invoke.resolve() }
  }

  // Answers once the sheet has gone (signed in and closed by signinClose,
  // or cancelled by the person).
  @objc public func signin(_ invoke: Invoke) throws {
    struct Args: Decodable { let url: String }
    let args = try invoke.parseArgs(Args.self)
    guard let u = URL(string: args.url), u.scheme == "https" else { invoke.reject("only https addresses"); return }
    DispatchQueue.main.async {
      self.auth?.cancel()
      // The scheme is never reached: the answer comes to the shell's 127.0.0.1 address.
      let s = ASWebAuthenticationSession(url: u, callbackURLScheme: "p37player") { _, _ in
        self.auth = nil
        invoke.resolve()
      }
      s.presentationContextProvider = self
      s.prefersEphemeralWebBrowserSession = false
      self.auth = s
      if !s.start() { self.auth = nil; invoke.reject("the sign-in sheet wouldn't open") }
    }
  }

  @objc public func signinClose(_ invoke: Invoke) throws {
    DispatchQueue.main.async { self.auth?.cancel(); invoke.resolve() }
  }

  // MARK: the lock screen

  private func commands(on: Bool) {
    let c = MPRemoteCommandCenter.shared()
    if on == commandsOn { return }
    commandsOn = on
    let all = [c.playCommand, c.pauseCommand, c.togglePlayPauseCommand, c.nextTrackCommand, c.previousTrackCommand, c.changePlaybackPositionCommand]
    for cmd in all { cmd.removeTarget(nil) }
    c.skipForwardCommand.isEnabled = false
    c.skipBackwardCommand.isEnabled = false
    guard on else { return }
    c.playCommand.addTarget { [weak self] _ in self?.note("lock screen: play"); self?.resume(); return .success }
    c.pauseCommand.addTarget { [weak self] _ in self?.note("lock screen: pause"); self?.pause(); return .success }
    c.togglePlayPauseCommand.addTarget { [weak self] _ in
      guard let self = self else { return .commandFailed }
      self.note("headset: play/pause")
      if self.playing { self.pause() } else { self.resume() }
      return .success
    }
    c.nextTrackCommand.addTarget { [weak self] _ in
      guard let self = self else { return .commandFailed }
      self.note("lock screen: next")
      self.start(self.index + 1, at: 0, play: self.playing)
      return .success
    }
    c.previousTrackCommand.addTarget { [weak self] _ in
      guard let self = self else { return .commandFailed }
      self.note("lock screen: previous")
      if self.position() > 0.5, let it = self.current, it.kind != "stop" {
        self.start(self.index, at: 0, play: self.playing)
      } else {
        self.start(max(0, self.index - 1), at: 0, play: self.playing)
      }
      return .success
    }
    c.changePlaybackPositionCommand.addTarget { [weak self] e in
      guard let self = self, let e = e as? MPChangePlaybackPositionCommandEvent, let it = self.current else { return .commandFailed }
      if it.kind == "track" {
        self.player.seek(to: CMTime(seconds: e.positionTime, preferredTimescale: 1000))
      } else if it.kind == "silence" {
        self.silenceDone = e.positionTime
        if self.silenceSince != nil { self.silenceSince = Date() }
      }
      self.nowPlaying()
      return .success
    }
    for cmd in all { cmd.isEnabled = true }
  }

  private func nowPlaying() {
    guard has else { return }
    guard let it = current, !ended else {
      MPNowPlayingInfoCenter.default().nowPlayingInfo = [MPMediaItemPropertyTitle: "37 Player", MPNowPlayingInfoPropertyPlaybackRate: 0.0]
      return
    }
    var info: [String: Any] = [:]
    switch it.kind {
    case "track":
      info[MPMediaItemPropertyTitle] = it.title ?? "?"
      if let a = it.artist, !a.isEmpty { info[MPMediaItemPropertyArtist] = a }
      if let a = it.album, !a.isEmpty { info[MPMediaItemPropertyAlbumTitle] = a }
      let d = player.currentItem?.duration.seconds ?? 0
      if d.isFinite, d > 0 { info[MPMediaItemPropertyPlaybackDuration] = d }
    case "silence":
      info[MPMediaItemPropertyTitle] = it.title ?? "Silence"
      info[MPMediaItemPropertyPlaybackDuration] = it.seconds ?? 0
    default:
      info[MPMediaItemPropertyTitle] = it.title ?? "Stop"
    }
    info[MPNowPlayingInfoPropertyElapsedPlaybackTime] = position()
    info[MPNowPlayingInfoPropertyPlaybackRate] = playing ? 1.0 : 0.0
    MPNowPlayingInfoCenter.default().nowPlayingInfo = info
  }

  private func note(_ s: String) {
    let f = DateFormatter()
    f.dateFormat = "HH:mm:ss"
    log.append(f.string(from: Date()) + " " + s)
    if log.count > 200 { log.removeFirst(log.count - 200) }
  }
}

extension NativeAudioPlugin: ASWebAuthenticationPresentationContextProviding {
  func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    return scenes.flatMap { $0.windows }.first { $0.isKeyWindow } ?? scenes.first?.windows.first ?? ASPresentationAnchor()
  }
}

@_cdecl("init_plugin_p37_native_audio")
func initPlugin() -> Plugin {
  return NativeAudioPlugin()
}
