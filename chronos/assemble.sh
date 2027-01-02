#!/bin/bash
# joins the 94 finished two-second chunks and the mix into the film: ./assemble.sh [crf] [out]
set -euo pipefail
SP=${CHRONOS_SCRATCH:-/tmp/claude-0/s/776947858829/scratchpad}; CRF=${1:-17}; OUT=${2:-$SP/Chronos.mp4}; L=$SP/renders/concat.txt; : > "$L"
for i in $(seq -f %03g 0 93); do f=$SP/renders/seg/c$i.mp4; [ -s "$f" ] || { echo "missing chunk c$i"; exit 1; }; echo "file '$f'" >> "$L"; done
ffmpeg -nostdin -v error -y -f concat -safe 0 -i "$L" -i "$SP/renders/mix.wav" -map 0:v -map 1:a \
  -vf "scale=in_color_matrix=bt709:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p" \
  -c:v libx264 -preset slow -crf "$CRF" -profile:v high -level 4.1 -maxrate 45M -bufsize 60M -g 48 -r 24 \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:a aac -b:a 320k -ar 48000 -movflags +faststart -metadata title="Chronos: a journey through 1.4 billion years" "$OUT"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration,pix_fmt,color_space -show_entries format=duration,size,bit_rate -of compact "$OUT"
