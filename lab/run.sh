#!/usr/bin/env bash
set -euo pipefail
mkdir -p reports
emu_pid=""
cleanup(){
  adb logcat -d -v threadtime >reports/logcat.txt 2>&1 || true
  adb shell dumpsys meminfo studio.varden.androidlab >reports/memory.txt 2>&1 || true
  adb shell dumpsys gfxinfo studio.varden.androidlab >reports/graphics.txt 2>&1 || true
  adb shell pkill -INT screenrecord >/dev/null 2>&1 || true
  sleep 2
  adb pull /sdcard/vars-lab.mp4 reports/screen.mp4 >/dev/null 2>&1 || true
  adb exec-out screencap -p >reports/final.png 2>/dev/null || true
  adb emu kill >/dev/null 2>&1 || true
  if [ -n "$emu_pid" ]; then kill "$emu_pid" 2>/dev/null || true; fi
}
trap cleanup EXIT
emulator -avd vars_lab -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 2048 >reports/emulator.txt 2>&1 &
emu_pid=$!
timeout 300 adb wait-for-device
for i in $(seq 1 150); do
  if [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; then break; fi
  sleep 2
done
test "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1
adb shell wm size "$SIZE"
adb shell wm density "$DENSITY"
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell svc wifi disable || true
adb shell svc data disable || true
adb shell input keyevent 82
adb shell getprop >reports/device.txt
adb install -r build/lab.apk
adb logcat -c
adb shell am start -W -n studio.varden.androidlab/.MainActivity | tee reports/launch.txt
adb shell screenrecord --size 1280x720 --time-limit 90 /sdcard/vars-lab.mp4 >reports/record.txt 2>&1 &
python3 lab/probe.py
