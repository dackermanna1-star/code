#!/usr/bin/env bash
# Render picture (1200 frames, motion-blurred), synthesise the track, and mux.
# Needs: node, ffmpeg, python3 with numpy + scipy. Run `npm install` first.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build && rm -f build/*.mkv
seq 0 15 | xargs -P "${JOBS:-4}" -I{} sh -c 'node render.js $(({}*75)) $(({}*75+75)) build/$(printf seg%02d {}).mkv 8'
for i in build/seg*.mkv; do echo "file '$PWD/$i'"; done > build/list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i build/list.txt -c copy build/master.mkv
python3 audio.py
ffmpeg -y -loglevel error -i build/master.mkv -i track.wav -map 0:v -map 1:a \
  -vf "scale=in_range=tv:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p" \
  -c:v libx264 -preset slow -crf 15 -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:a aac -b:a 320k -movflags +faststart -t 20 ../camry-evolution.mp4
