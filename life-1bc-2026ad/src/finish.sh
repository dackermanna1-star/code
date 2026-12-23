#!/bin/bash
# composite all 900 frames in four parallel parts, then join, add the score, and encode
cd "$(dirname "$0")"; mkdir -p ../seg
for k in 0 1 2 3; do ../env/bin/python comp.py ../out ../seg/$k.mkv $((k*225))-$((k*225+224)) > ../seg/$k.log 2>&1 & done; wait
for k in 0 1 2 3; do echo "file '$k.mkv'"; done > ../seg/list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i ../seg/list.txt -i ../aud/life.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf ${CRF:-16} -profile:v high -pix_fmt yuv420p -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 320k -t 30 -movflags +faststart ../life-1bc-2026ad.mp4 && ls -la ../life-1bc-2026ad.mp4
