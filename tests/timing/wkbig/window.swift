// A plain window on this Mac's own WebKit (the engine Safari uses), loading
// one address, closing itself after the seconds given. Safari itself asks
// before opening a plain-HTTP address, which nothing can answer for it.
//   swiftc -O -o p37wkbig window.swift && ./p37wkbig <address> <seconds>
import Cocoa
import WebKit
class Delegate: NSObject, NSApplicationDelegate {
  var win: NSWindow!; var web: WKWebView!
  func applicationDidFinishLaunching(_ n: Notification) {
    let r = NSRect(x: 80, y: 80, width: 1200, height: 800)
    // WebKit suspends a page whose window can't be seen (covered, or the display asleep) after a few
    // minutes, and sometimes at once: the page then runs nothing at all. Not this one.
    let cfg = WKWebViewConfiguration()
    if #available(macOS 14.0, *) { cfg.preferences.inactiveSchedulingPolicy = .none }
    web = WKWebView(frame: r, configuration: cfg)
    win = NSWindow(contentRect: r, styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
    win.title = "37 Player: a measurement in WebKit (closes by itself)"
    win.contentView = web; win.makeKeyAndOrderFront(nil)
    web.load(URLRequest(url: URL(string: CommandLine.arguments[1])!))
    DispatchQueue.main.asyncAfter(deadline: .now() + (Double(CommandLine.arguments[2]) ?? 300)) { NSApp.terminate(nil) }
  }
}
let app = NSApplication.shared; let delegate = Delegate(); app.delegate = delegate; app.setActivationPolicy(.accessory); app.run()
