#!/bin/bash
# Runs tests in another engine, through Playwright (engines/adapter.js):
#   ./run-engines.sh webkit                 (every test, as run-all.sh lists them)
#   ./run-engines.sh webkit --topic sync    (one topic's batch; --quick the quick set)
#   ./run-engines.sh firefox e2e conv       (just these)
# WebKit is Safari's engine (and the iPad's, and the Mac desktop app's);
# Firefox's is Gecko. Needs Playwright and its browsers:
#   npm i --no-save playwright && npx playwright install --with-deps webkit firefox
# On GitHub: .github/workflows/tests-engines.yml, before a merge to main or when asked.
cd "$(dirname "$0")"
engine="$1"; shift
[ "$engine" = webkit ] || [ "$engine" = firefox ] || [ "$engine" = chromium ] || { echo "usage: $0 webkit|firefox|chromium [tests…]"; exit 2; }
# Tests that only Chrome can run: marked "chrome" in topics.txt, which says why
# (also docs/notes/testing.md).
[ "$engine" = chromium ] || export SKIP="$(grep -v -E '^\s*(#|$)' topics.txt | awk '$3 == "chrome" || $4 == "chrome" {print $1}' | tr '\n' ' ')"
# The desktop and phone apps run in WebKit (Mac, Linux, iOS) or Chromium
# (Windows' WebView2, Android), never in Firefox: their tests (topic
# desktop-app) are skipped there (18 Dec 2026; playaddr and silenceshell
# failed there over the stand-in shell, which no real app would meet).
# Marked nowebkit: what Playwright's WebKit can't do and Safari can (meet,
# 24 Dec 2026: its two pages never connect to each other).
[ "$engine" = webkit ] && export SKIP="$SKIP $(grep -v -E '^\s*(#|$)' topics.txt | awk '$3 == "nowebkit" || $4 == "nowebkit" {print $1}' | tr '\n' ' ')"
[ "$engine" = firefox ] && export SKIP="$SKIP $(grep -v -E '^\s*(#|$)' topics.txt | awk '$2 == "desktop-app" || $3 == "nofirefox" || $4 == "nofirefox" {print $1}' | tr '\n' ' ')"
export ENGINE="$engine" NODE_OPTIONS="--require $PWD/engines/hook.js"
exec ./run-all.sh "$@"
