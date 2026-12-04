#!/bin/bash
# Plays the prompter and records your voice at the same time. Read each white line aloud.
cd "$(dirname "$0")"
DEV=$(ffmpeg -f avfoundation -list_devices true -i "" 2>&1)
MIC="${MIC:-External Microphone}"
echo "$DEV" | grep -q "] $MIC" || MIC="MacBook Air Microphone"
echo
echo "  Haqdaar voice-over  (mic: $MIC)"
echo "  A window will play the demo. After a 3-second countdown, read the WHITE text"
echo "  at the bottom, calmly, in your own voice. It takes 1 min 43 s."
echo
read -r -p "  Press Enter when you are ready... " _
if ! ffmpeg -v error -y -f avfoundation -i ":$MIC" -t 0.3 /tmp/haqdaar_mictest.wav 2>/tmp/haqdaar_mic.err; then
  echo "  The mic could not be opened: $(cat /tmp/haqdaar_mic.err)"
  echo "  Allow microphone access for this app in System Settings > Privacy & Security > Microphone, then run this again."
  exit 1
fi
rm -f /tmp/haqdaar_mictest.wav
ffmpeg -v error -y -f avfoundation -i ":$MIC" -ac 1 -ar 48000 -t 104 voice.wav &
REC=$!
ffplay -v error -autoexit -window_title "Haqdaar: read the white line" -x 1120 -y 925 prompter.mp4
wait $REC
echo
echo "  Done, saved voice.wav. Tell Claude 'recorded'."
