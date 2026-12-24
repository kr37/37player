#!/usr/bin/env python3
"""Builds www/37-player.html in the folder given: a copy of the page with the
tests' hooks, probe.js and probe2.js added just before the app starts. The real
37-player.html is never changed."""
import os, sys
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1]
src = open(os.path.join(here, "..", "..", "..", "37-player.html"), encoding="utf-8").read()
hooks = open(os.path.join(here, "..", "..", "debug-hooks.js"), encoding="utf-8").read()
probe = open(os.path.join(here, "probe.js"), encoding="utf-8").read() + "\n" + open(os.path.join(here, "probe2.js"), encoding="utf-8").read()
mark = "(async function init(){"
if mark not in src: sys.exit("Start of the app not found: has init() been renamed?")
os.makedirs(os.path.join(out, "www"), exist_ok=True)
open(os.path.join(out, "www", "37-player.html"), "w", encoding="utf-8").write(src.replace(mark, hooks + "\n" + probe + "\n" + mark, 1))
