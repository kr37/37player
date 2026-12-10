// Prints a 37 Player playlist sheet the way the Mac app does, without the
// print panel, and says how many pages it took (2.9.027; kr37, 9 Dec 2026:
// a sheet fitted to one Letter page spilled a line in the Mac app, and no
// test outside a Mac can print through WebKit).
//
// On a Mac (macOS 11 or later, Xcode's command line tools):
//   swift tests/mac/printpdf.swift [sheet.html]
// With no file it prints wishfulfilling-sheet.html, beside this script: a
// 26-row playlist with two stops and a silence, as kr37 printed it on
// 9 Dec (24 pt largest, rows numbered, no albums or waveforms, Letter).
// Settings, if wanted: ZOOMS=1,1.15,1.3,1.45 (the app's Sizes to try),
// PAPER=letter or a4, SIZE=24 (the largest text size), MARGIN=0 (the print
// panel's own margins, in points, around the sheet's).
//
// What it does, for each Size: lays the sheet out in a WebKit view as wide
// as the paper leaves (the dialog's preview), fits it as Fit does (95%;
// printFitSizesIn in 37-player.html, same numbers), sets the view's zoom
// to the Size and prints to a PDF in /tmp, as the app's print panel would
// with Save as PDF. Then it reads the PDF back: pages, where the printing
// sits on page 1, and the scale it printed at (the first title, its
// width in the PDF against its width in the layout). Then the
// same again with the print view zoomed by 1 over that scale.
// kr37's run (9 Dec, macOS, Letter): not corrected, 1.0709 at 100%,
// 1.0956 at 115%, 1.1197 at 130%, 1.1468 at 145%, all 2 pages; corrected,
// 1.0084 to 1.0169, all 1 page. 37-player.html's printWindowZoom uses the
// two together (1.08 + 0.192 × (Size − 1)), 2.9.028.
// Send kr37's session the lines it prints (and the PDFs, if asked).
import Cocoa
import WebKit
import PDFKit

setbuf(stdout, nil)
let env = ProcessInfo.processInfo.environment
let scriptDir = URL(fileURLWithPath: CommandLine.arguments[0]).deletingLastPathComponent()
let input = CommandLine.arguments.count > 1
  ? URL(fileURLWithPath: CommandLine.arguments[1])
  : scriptDir.appendingPathComponent("wishfulfilling-sheet.html")
let paper = (env["PAPER"] ?? "letter").lowercased() == "a4" ? "a4" : "letter"
let largest = Double(env["SIZE"] ?? "") ?? 24
let panelMargin = Double(env["MARGIN"] ?? "") ?? 0

// The same numbers as 37-player.html (PRINT_PAPERS, printBox, PRINT_MIN_FIT_SIZE).
let paperMM: (w: Double, h: Double) = paper == "a4" ? (210, 297) : (215.9, 279.4)
let pxPerMM = 96.0 / 25.4
let boxW = floor((paperMM.w - 28) * pxPerMM), boxH = floor((paperMM.h - 30) * pxPerMM)
let minFit = 7.0
let webkitShrink = 1.25

// For each of the app's Sizes: print as 2.9.026 did (the print view not
// zoomed), measure the scale the sheet printed at (a word's width in the
// PDF against its width in the layout), then print again with the print
// view zoomed by 1 over that scale, which should come out at the layout's
// own size, on one page (2.9.028).
let zooms: [Double] = (env["ZOOMS"] ?? "1,1.15,1.3,1.45").split(separator: ",").compactMap { Double($0.trimmingCharacters(in: .whitespaces)) }
struct Way { let name: String; let zoom: Double; var printZoom: Double? }
var ways: [Way] = zooms.flatMap { z in [Way(name: "Size \(Int(z * 100))%, not corrected", zoom: z, printZoom: 1),
                                        Way(name: "Size \(Int(z * 100))%, corrected    ", zoom: z, printZoom: nil)] }
let slack = 0.95
var measuredScale: [Double: Double] = [:]

// A plain top-level let (a global), which the class below can use; a
// guard-let here would be local to the script's top level.
let html: String = {
  guard let text = try? String(contentsOf: input, encoding: .utf8) else { print("Can't read \(input.path)"); exit(1) }
  return text
}()
print("Sheet: \(input.lastPathComponent); paper \(paper), Sizes \(zooms), largest size \(largest) pt, panel margins \(panelMargin) pt")

// Fit, as printFitSizesIn: each sheet's --fs searched down from the largest
// size until its height fits target px.
func fitScript(target: Double) -> String {
  return """
  (function(){
    document.documentElement.style.overflow = 'hidden';
    const target = \(target), out = [];
    document.querySelectorAll('section.sheet').forEach(sec=>{
      const at = fs=>{ sec.style.setProperty('--fs', fs + 'pt'); return sec.getBoundingClientRect().height; };
      let fs = \(largest);
      if(at(fs) > target){
        let lo = \(minFit), hi = \(largest);
        if(at(lo) > target) fs = lo;
        else { for(let i = 0; i < 10; i++){ const mid = (lo + hi) / 2; if(at(mid) <= target) lo = mid; else hi = mid; } fs = Math.floor(lo * 4) / 4; }
        at(fs);
      }
      out.push(fs + ' pt');
    });
    document.documentElement.style.overflow = '';
    // The first title (one line), its width in the layout (CSS px).
    const txt = document.querySelector('td.title .txt'), node = txt && txt.firstChild;
    let w = 0, word = '';
    if(node && node.nodeType === 3){ word = node.textContent.trim(); const r = document.createRange(); const at = node.textContent.indexOf(word); r.setStart(node, at); r.setEnd(node, at + word.length); w = r.getBoundingClientRect().width; }
    return out.join('; ') + '|' + word + '|' + w;
  })()
  """
}

final class Runner: NSObject, WKNavigationDelegate {
  let window = NSWindow(contentRect: NSRect(x: -20000.0, y: 0.0, width: boxW, height: boxH),
                        styleMask: [.borderless], backing: .buffered, defer: false)
  var web: WKWebView!
  var index = 0
  var fitted = ""
  var word = ""
  var wordPx = 0.0

  func start(){ next() }

  func next(){
    guard index < ways.count else {
      print("Done. The PDFs are in /tmp (37player-print-*.pdf).")
      print("Scale printed at, not corrected: " + zooms.map { "\(Int($0 * 100))% \(String(format: "%.4f", measuredScale[$0] ?? 0))" }.joined(separator: ", "))
      exit(0)
    }
    web = WKWebView(frame: NSRect(x: 0, y: 0, width: boxW, height: boxH), configuration: WKWebViewConfiguration())
    web.navigationDelegate = self
    window.contentView = web
    window.orderBack(nil)
    web.loadHTMLString(html, baseURL: input.deletingLastPathComponent())
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!){
    let way = ways[index]
    webView.evaluateJavaScript(fitScript(target: boxH * slack)) { result, error in
      let parts = ((result as? String) ?? "fit failed: \(String(describing: error))||0").components(separatedBy: "|")
      self.fitted = parts[0]; self.word = parts.count > 1 ? parts[1] : ""; self.wordPx = parts.count > 2 ? (Double(parts[2]) ?? 0) : 0
      // The print view's zoom, as printSheetsInWindow sets it on its host:
      // 1, or 1 over the scale this Size printed at (measured just before).
      let printZoom = way.printZoom ?? (1 / (measuredScale[way.zoom] ?? 1))
      ways[self.index].printZoom = printZoom
      let css = "@media print { body { zoom: \(printZoom); } }"
      webView.evaluateJavaScript("(function(){ const s = document.createElement('style'); s.textContent = '\(css)'; document.head.appendChild(s); })()") { _, _ in
        if #available(macOS 11.0, *) { webView.pageZoom = CGFloat(way.zoom) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5){ self.printNow(way) }
      }
    }
  }

  func printNow(_ way: Way){
    let out = URL(fileURLWithPath: "/tmp/37player-print-\(index + 1)-size\(Int(way.zoom * 100))-\(way.printZoom == 1 ? "as-before" : "corrected").pdf")
    try? FileManager.default.removeItem(at: out)
    let info = NSPrintInfo.shared.copy() as! NSPrintInfo
    info.paperSize = paper == "a4" ? NSSize(width: 595.28, height: 841.89) : NSSize(width: 612, height: 792)
    let m = CGFloat(panelMargin)
    info.topMargin = m; info.bottomMargin = m
    info.leftMargin = m; info.rightMargin = m
    info.jobDisposition = .save
    info.dictionary().setObject(out, forKey: NSPrintInfo.AttributeKey.jobSavingURL as NSCopying)
    let op = web.printOperation(with: info)
    op.showsPrintPanel = false
    op.showsProgressPanel = false
    op.view?.frame = web.bounds
    let ctx = Unmanaged.passRetained(out as NSURL).toOpaque()
    op.runModal(for: window, delegate: self, didRun: #selector(printed(_:success:contextInfo:)), contextInfo: ctx)
  }

  @objc func printed(_ op: NSPrintOperation, success: Bool, contextInfo: UnsafeMutableRawPointer?){
    let way = ways[index]
    let out = contextInfo.map { Unmanaged<NSURL>.fromOpaque($0).takeRetainedValue() as URL }
    var line = "\(way.name) (print zoom \(String(format: "%.4f", way.printZoom ?? 0))): fitted \(fitted) -> "
    if success, let out = out, let doc = PDFDocument(url: out) {
      line += "\(doc.pageCount) page\(doc.pageCount == 1 ? "" : "s")"
      // The scale it printed at: the title's width in the PDF (pt) over its
      // width in the layout (px, 0.75 pt each).
      if !word.isEmpty, wordPx > 0, let found = doc.findString(word, withOptions: []).first, let pg = found.pages.first {
        let scale = Double(found.bounds(for: pg).width) / (wordPx * 0.75)
        line += String(format: ", printed at %.4f of its size", scale)
        if way.printZoom == 1 { measuredScale[way.zoom] = scale }
      }
      if let page = doc.page(at: 0) {
        let media = page.bounds(for: .mediaBox)
        if let sel = page.selection(for: media) {
          let r = sel.bounds(for: page)
          let mm = { (pt: CGFloat) in String(format: "%.1f", Double(pt) / 72 * 25.4) }
          line += "; page 1's printing: left \(mm(r.minX)) mm, right \(mm(media.width - r.maxX)) mm, top \(mm(media.height - r.maxY)) mm, bottom \(mm(r.minY)) mm"
        }
      }
      if doc.pageCount > 1, let p2 = doc.page(at: 1), let text = p2.string {
        line += "; on page 2: \"\(text.replacingOccurrences(of: "\n", with: " / ").prefix(80))\""
      }
    } else {
      line += "printing failed"
    }
    print(line)
    index += 1
    DispatchQueue.main.async { self.next() }
  }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let runner = Runner()
DispatchQueue.main.async { runner.start() }
app.run()
