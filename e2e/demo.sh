#!/usr/bin/env bash
# Walks through every screen after the smoke test has connected the fake wallet,
# saving a screenshot at each stop. The screen recording from smoke.sh covers it.
set -uo pipefail

ADB="${ADB:-adb}"
OUT="${1:-e2e-out}"
SNAP="$OUT/ui-demo.xml"

GATE_VICTIM=5tCdfzYn6Tcxeuo26K6Ggs4twaR3eJZ9hegNMpX9RUr7
GATE_REAL=8SnDMnwnkKdKNtiL5Tq1Zxaf86Wig9oSNjKkW2cMGNKH
GATE_FAKE=8SnDSTuTzYmBs69W39iaoGyGVjHjeuRjgegH7BEMGNKH
SEEKER_OWNER=D2ehKLUQApN8ZxcANjwuTJC7bk7BMJn2voofXy17tCrs
HOME_MARK='Checked before you sign|People you really pay|Fake senders in your history|Look up any address|Add these checks'

snap() {
  $ADB shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  $ADB shell cat /sdcard/ui.xml 2>/dev/null | tr '<' '\n<' > "$SNAP"
}
has() { grep -Eq -- "$1" "$SNAP"; }
wait_for() {
  local end=$(( SECONDS + ${2:-30} ))
  while [ "$SECONDS" -lt "$end" ]; do snap; has "$1" && return 0; sleep 1; done
  return 1
}
# Looks for text further down the screen as well, for results that land below the fold.
wait_below() {
  local end=$(( SECONDS + ${2:-30} ))
  while [ "$SECONDS" -lt "$end" ]; do
    wait_for "$1" 4 && return 0
    scroll_down
  done
  return 1
}
center() {
  grep -E -- "$1" "$SNAP" | head -1 \
    | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\].*/\1 \2 \3 \4/p' \
    | awk '{print int(($1+$3)/2), int(($2+$4)/2)}'
}
# The CI emulator is 320x640, so swipes are sized from the real screen.
read -r SCREEN_W SCREEN_H < <($ADB shell wm size | sed -n 's/.*: *\([0-9]*\)x\([0-9]*\).*/\1 \2/p' | tail -1)
SCREEN_W=${SCREEN_W:-1080}
SCREEN_H=${SCREEN_H:-2340}
MID_X=$(( SCREEN_W / 2 ))
LOW_Y=$(( SCREEN_H * 3 / 4 ))
HIGH_Y=$(( SCREEN_H / 3 ))
scroll_down() { $ADB shell input swipe $MID_X $LOW_Y $MID_X $HIGH_Y 300; sleep 1; }
scroll_up() { $ADB shell input swipe $MID_X $HIGH_Y $MID_X $LOW_Y 300; sleep 1; }
tap() {
  local c i
  for i in 1 2 3 4; do
    snap
    c=$(center "$1")
    if [ -n "$c" ]; then $ADB shell input tap $c; sleep 1; return 0; fi
    scroll_down
  done
  echo "MISS: $1"
  return 1
}
type_into() {
  tap "$1" || return 1
  $ADB shell input text "$2"
  sleep 1
  hide_keyboard
}
hide_keyboard() {
  if $ADB shell dumpsys input_method 2>/dev/null | grep -q 'mInputShown=true'; then
    $ADB shell input keyevent 4
    sleep 1
  fi
}
shot() { $ADB exec-out screencap -p > "$OUT/$1.png"; }
back_home() {
  local i
  for i in 1 2 3 4 5; do
    snap
    has "$HOME_MARK" && { scroll_up; return 0; }
    $ADB shell input keyevent 4
    sleep 1
  done
  return 1
}
step() { echo "PASS: $1"; }
fail() { echo "FAIL: $1"; }

# 1. A real victim: the Gate.io case from Watch a wallet.
back_home
tap 'text="Watch a wallet"'
tap 'case-gate'
if wait_for 'inbox-summary' 60; then step "poison inbox on the Gate.io victim"; else fail "poison inbox"; fi
sleep 2
shot 04-poison-inbox
scroll_down
shot 05-poison-detail

# 2. The same wallet's tokens.
back_home
tap 'text="Watch a wallet"'
type_into 'watch-address' "$GATE_VICTIM"
tap 'watch-tokens'
if wait_for 'in SOL and real tokens' 60; then step "token check"; else fail "token check"; fi
sleep 1
shot 06-token-check

# 3. Save the real Gate.io address as a contact.
back_home
tap 'text="Trusted contacts"'
type_into 'contact-name' 'Gate.io%sdeposit'
type_into 'contact-address' "$GATE_REAL"
tap 'contact-save'
if wait_below 'text="1 saved"' 15; then step "contact saved"; else fail "contact saved"; fi
shot 07-contacts

# 3b. A contact who owns a Seeker gets a badge from their Genesis Token.
type_into 'contact-name' 'Seeker%sfriend'
type_into 'contact-address' "$SEEKER_OWNER"
tap 'contact-save'
sleep 2
if wait_below 'Seeker #20' 45; then step "Seeker badge on a contact"; else fail "Seeker badge"; fi
shot 07b-seeker-contact

# 4. Try to send to the lookalike that drained the wallet.
back_home
tap 'text="Send safely"'
type_into 'send-recipient' "$GATE_FAKE"
type_into 'send-amount' '1'
if wait_for "Looks like Gate.io deposit" 10; then step "lookalike caught on the phone"; else fail "lookalike on the phone"; fi
shot 08-send-lookalike
tap 'send-check'
if wait_for 'send-verdict' 60; then step "send verdict"; else fail "send verdict"; fi
sleep 1
shot 09-send-verdict
scroll_down
shot 10-send-verdict-detail

# 5. The developer page runs the same check as an API call.
back_home
tap 'text="For developers"'
tap 'text="Run the check"'
if wait_for 'block: ' 60; then step "developer check"; else fail "developer check"; fi
scroll_down
shot 11-developers

back_home
shot 12-home
