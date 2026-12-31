#!/bin/bash
# mix, join, measured loudness, encode: a high quality master and one under GitHub's 100 MB file limit
cd /tmp/claude-0/s/580219458783/scratchpad; P=venv/bin/python; O=derry/out
[ "$1" = video ] || { $P derry/t/mix.py | grep -v Fontc; 
J=$(ffmpeg -hide_banner -nostats -i $O/mix.wav -af loudnorm=I=-15.5:TP=-1.5:LRA=14:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p'); g(){ echo "$J" | grep "\"$1\"" | cut -d'"' -f4; }
G=$($P -c "print(round(-15.0-($(g input_i)),2))"); ffmpeg -v error -y -i $O/mix.wav -af "volume=${G}dB,aresample=192000,alimiter=limit=0.82:attack=3:release=60:level=disabled,aresample=48000" -c:a aac -b:a 192k $O/final_new.m4a; mv $O/final_new.m4a $O/final.m4a; echo "gain $G"; ffmpeg -hide_banner -nostats -i $O/final.m4a -af ebur128=peak=true:framelog=quiet -f null - 2>&1 | grep -E " I:|LRA:|Peak:"; }
[ "$1" = audio ] && exit 0
$P derry/t/render.py join 2>&1 | grep -v Fontc
ffmpeg -v error -y -i $O/picture.mp4 -i $O/final.m4a -map 0:v -map 1:a -vf hqdn3d=1:.8:2:2 -c:v libx264 -preset fast -crf 17 -maxrate 9M -bufsize 18M -tune animation -pix_fmt yuv420p -c:a copy -shortest -movflags +faststart $O/nobody_missing_hq.mp4; ls -la $O/nobody_missing_hq.mp4
for p in 1 2; do ffmpeg -v error -y -i $O/picture.mp4 $([ $p = 2 ] && echo "-i $O/final.m4a -map 0:v -map 1:a -c:a aac -b:a 144k -shortest -movflags +faststart" || echo "-an -f null") -vf hqdn3d=2:1.5:4:3 -c:v libx264 -preset fast -b:v 940k -maxrate 4M -bufsize 8M -tune animation -pix_fmt yuv420p -pass $p -passlogfile $O/2p $([ $p = 2 ] && echo $O/nobody_missing_ep1.mp4 || echo /dev/null); done; ls -la $O/nobody_missing_ep1.mp4; date +%T
