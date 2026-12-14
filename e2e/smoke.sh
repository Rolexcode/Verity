#!/usr/bin/env bash
# Installs the release APK and fakewallet on a running emulator, connects through
# Mobile Wallet Adapter, and saves screenshots and a screen recording to e2e-out/.
set -uo pipefail

ADB="${ADB:-adb}"
APP=com.rolexcode.verity
APK="${APK:-$(ls -1 *.apk 2>/dev/null | grep -v fakewallet | head -1)}"
FW=com.solana.mobilewalletadapter.fakewallet
OUT=e2e-out
SNAP="$OUT/ui.xml"
mkdir -p "$OUT"

snap() {
  $ADB shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  $ADB shell cat /sdcard/ui.xml 2>/dev/null | tr '<' '\n<' > "$SNAP"
}
hasg() { grep -q -- "$1" "$SNAP"; }
wait_for() {
  local end=$(( SECONDS + ${2:-30} ))
  while [ "$SECONDS" -lt "$end" ]; do snap; hasg "$1" && return 0; sleep 1; done
  return 1
}
tap() {
  local c x y
  snap
  c=$(grep -- "$1" "$SNAP" | head -1 \
      | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\].*/\1 \2 \3 \4/p')
  [ -z "$c" ] && return 1
  x=$(echo "$c" | awk '{print int(($1+$3)/2)}')
  y=$(echo "$c" | awk '{print int(($2+$4)/2)}')
  $ADB shell input tap "$x" "$y"
}
shot() { $ADB exec-out screencap -p > "$OUT/$1.png"; }

$ADB install -r "$APK" || { echo "FAIL: app install"; exit 1; }
$ADB install -r fakewallet-v1-debug.apk || { echo "FAIL: fakewallet install"; exit 1; }

# screenrecord stops at three minutes, so the walk-through is recorded in parts.
( i=1; while :; do $ADB shell screenrecord --time-limit 170 /sdcard/run-$i.mp4; i=$((i + 1)); done ) &
REC=$!

$ADB shell am start -n "$APP/.MainActivity"
if wait_for 'connect-with-seeker' 90; then echo "PASS: app launched"; else shot launch-failed; echo "FAIL: app did not show the connect button"; $ADB logcat -d | tail -200 > "$OUT/logcat.txt"; exit 1; fi
shot 01-home

tap 'connect-with-seeker'
if wait_for 'id/btn_authorize"' 40; then echo "PASS: wallet opened"; else shot wallet-missing; echo "FAIL: wallet never opened"; exit 1; fi
shot 02-wallet
tap 'id/btn_authorize"'
sleep 4
$ADB shell am start -n "$APP/.MainActivity" >/dev/null 2>&1
sleep 3
snap
shot 03-connected
if hasg 'fakewallet' || hasg 'Disconnect' || hasg 'DISCONNECT'; then echo "PASS: connected"; else echo "FAIL: no connected state"; fi

if [ -f e2e/demo.sh ]; then bash e2e/demo.sh "$OUT" || echo "demo script reported a failure"; fi

sleep 2
kill $REC 2>/dev/null
$ADB shell pkill -INT screenrecord >/dev/null 2>&1; sleep 4
PARTS=()
for i in 1 2 3 4 5; do
  $ADB pull /sdcard/run-$i.mp4 "$OUT/run-$i.mp4" >/dev/null 2>&1 && PARTS+=("$OUT/run-$i.mp4")
done
if [ "${#PARTS[@]}" -gt 1 ]; then
  command -v ffmpeg >/dev/null || { sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg; } >/dev/null 2>&1
  printf "file '%s'\n" "${PARTS[@]##*/}" > "$OUT/parts.txt"
  (cd "$OUT" && ffmpeg -v error -y -f concat -safe 0 -i parts.txt -c copy run.mp4) || cp "${PARTS[0]}" "$OUT/run.mp4"
  rm -f "$OUT/parts.txt"
elif [ "${#PARTS[@]}" -eq 1 ]; then
  cp "${PARTS[0]}" "$OUT/run.mp4"
fi
$ADB logcat -d | tail -300 > "$OUT/logcat.txt"
