#!/bin/bash
# Makes a fresh shared library for one test run and prints its join code:
#   node miss.js "$(./new-library.sh)"
cd "$(dirname "$0")"
# (Not the clock's last digits alone: a Mac's date gives microseconds, so
# those ended in 000, a thousand names, and an old run's library was met.)
name="t$(date +%s)$(printf '%05d' $RANDOM)"
SYNC37_DATA_DIR="$PWD/syncdata" php ../sync.php create "$name" "Test" "test passphrase number $name" > /dev/null || exit 1
echo "$name test passphrase number $name"
