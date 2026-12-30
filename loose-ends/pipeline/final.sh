#!/bin/bash
# mix, join, encode: one high quality master and one under GitHub's 100 MB file limit
cd /tmp/claude-0/s/580219458783/scratchpad; P=venv/bin/python; O=out
$P tools/render.py mix && $P tools/render.py join || exit 1
# measured two-pass loudness so quiet scenes stay quiet
J=$(ffmpeg -hide_banner -nostats -i $O/mix.wav -af loudnorm=I=-15.5:TP=-1.5:LRA=14:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p'); echo "$J" | tr -d '\n\t'; echo
g(){ echo "$J" | grep "\"$1\"" | cut -d'"' -f4; }
ffmpeg -v error -y -i $O/mix.wav -af "loudnorm=I=-15.5:TP=-1.5:LRA=14:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true" -ar 48000 -c:a aac -b:a 192k $O/final.m4a
echo "audio ready $(date +%T)"
[ "$1" = audio ] && exit 0
ffmpeg -v error -y -i $O/full/video.mp4 -i $O/final.m4a -map 0:v -map 1:a -vf hqdn3d=1.5:1.2:3:2.5 -c:v libx264 -preset fast -crf 20 -maxrate 6M -bufsize 12M -tune animation -pix_fmt yuv420p -c:a copy -shortest -movflags +faststart $O/loose_ends_pilot_hq.mp4; ls -la $O/loose_ends_pilot_hq.mp4; date +%T
for p in 1 2; do ffmpeg -v error -y -i $O/full/video.mp4 $([ $p = 2 ] && echo "-i $O/final.m4a -map 0:v -map 1:a -c:a aac -b:a 128k -shortest -movflags +faststart" || echo "-an -f null") -vf hqdn3d=3:2:6:5 -c:v libx264 -preset fast -b:v 800k -maxrate 3M -bufsize 6M -tune animation -pix_fmt yuv420p -pass $p -passlogfile $O/2p $([ $p = 2 ] && echo $O/loose_ends_pilot.mp4 || echo /dev/null); done; ls -la $O/loose_ends_pilot.mp4; date +%T
