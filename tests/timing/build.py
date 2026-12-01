#!/usr/bin/env python3
"""Builds a measuring copy of ../../37-player.html for the timing audit
(desktop/AUDIT-timing.md): the tests' own hooks (../debug-hooks.js), a way to
call the page's functions (window.__ev), and a wrapper that counts every timer
and animation frame by the line that set it. Written outside the repo:
  python3 build.py <folder to write www/ into> [opfs]
"opfs" keeps the library as files (FolderLibraryStore), as the desktop app
and a folder library in Chrome do, instead of IndexedDB.
The real 37-player.html is never changed."""
import os, sys
here = os.path.dirname(os.path.abspath(__file__))
out, store = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "")
src = open(os.path.join(here, "..", "..", "37-player.html"), encoding="utf-8").read()
hooks = open(os.path.join(here, "..", "debug-hooks.js"), encoding="utf-8").read()
mark = "(async function init(){"
if mark not in src: sys.exit("Start of the app not found: has init() been renamed?")
src = src.replace(mark, hooks + "\nwindow.__ev = (s)=> eval(s);\n" + mark, 1)
f = "function sharedTransfersOutstanding(){"
if f in src: src = src.replace(f, f + " if(window.__fakeOut != null) return window.__fakeOut;", 1)
# Counted from the first line of the page, on one line, so the line numbers in
# the results are the real file's (up to the hooks, near the end).
timers = r"""(function(){
  const T = window.__timers = {byKey: {}};
  const where = ()=> (new Error().stack || "").split("\n").slice(3, 6).map(l=> (l.match(/:(\d+):\d+\)?$/) || [])[1]).filter(Boolean).join("<");
  const note = (k)=> T.byKey[k] || (T.byKey[k] = {set: 0, fired: 0, ms: 0, max: 0});
  const timed = (rec, fn)=> function(){ const t0 = performance.now(); try{ return fn.apply(this, arguments); } finally { const d = performance.now() - t0; rec.fired++; rec.ms += d; if(d > rec.max) rec.max = d; } };
  const wrap = (name, orig)=> function(fn, ms){
    if(typeof fn !== "function") return orig.apply(window, arguments);
    const rec = note(name + " line " + where() + ", " + (ms | 0) + " ms"); rec.set++;
    const args = Array.prototype.slice.call(arguments); args[0] = timed(rec, fn);
    return orig.apply(window, args);
  };
  window.setTimeout = wrap("timeout", window.setTimeout);
  window.setInterval = wrap("interval", window.setInterval);
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = function(fn){ const rec = note("frame line " + where()); rec.set++; return raf.call(window, timed(rec, fn)); };
  window.__long = [];
  try{ new PerformanceObserver(l=>{ for(const e of l.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({entryTypes: ["longtask"]}); }catch(err){}
  window.__timersReset = ()=>{ for(const k in T.byKey){ const r = T.byKey[k]; r.set = r.fired = r.ms = r.max = 0; } window.__long = []; };
})();"""
head = "<head><script>" + timers.replace("\n", " ") + "</script>"
if store: head += "<script>window.__p37Store = %r;</script>" % store
src = src.replace("<head>", head, 1)
os.makedirs(os.path.join(out, "www"), exist_ok=True)
open(os.path.join(out, "www", "37-player.html"), "w", encoding="utf-8").write(src)
print("measuring copy written to " + os.path.join(out, "www", "37-player.html") + (" (library kept as files)" if store else ""))
