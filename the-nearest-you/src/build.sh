#!/bin/bash
# Build the film from finished takes, stills and stems. Usage: build.sh stems | picture | master | web | high
set -e; cd "$(dirname "$0")"; W=/opt/work; N=${N:-56}; P=${P:-4}; export OMP_NUM_THREADS=1 NUMBA_NUM_THREADS=1
case $1 in
 stems)   printf '%s\n' cold marks direction distance branch branch2 stranger stranger2 everett ending | xargs -P $P -I{} python3 sound.py {}; python3 sound.py mix;;
 picture) mkdir -p $W/seg; seq 0 $((N-1)) | xargs -P $P -I{} python3 film.py chunk {} $N $W/seg;;
 master)  for i in $(seq -f %03g 0 $((N-1))); do echo "file '$W/seg/$i.mkv'"; done > $W/seg/list.txt
          ffmpeg -y -loglevel error -f concat -safe 0 -i $W/seg/list.txt -i $W/mix.wav -i ../the-nearest-you.en.srt -map 0:v -map 1:a -map 2 -c:v copy -c:a aac -b:a 320k -c:s mov_text -metadata:s:s:0 language=eng -metadata:s:a:0 language=eng -metadata title="The Nearest You" -movflags +faststart $W/the-nearest-you-master.mp4;;
 web)     D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $W/the-nearest-you-master.mp4); K=$(python3 -c "print(int((${MB:-98}*8000-160*$D)/$D))"); cd $W      # small enough for the repository
          F=format=yuv420p10le,hqdn3d=2:1.5:5:5,format=yuv420p; X="-c:v libx264 -preset slow -tune film -aq-mode 3 -aq-strength 1.1 -bf 5 -b:v ${K}k -maxrate 6M -bufsize 12M"
          ffmpeg -y -loglevel error -i the-nearest-you-master.mp4 -map 0:v -vf $F $X -pass 1 -an -f null /dev/null
          ffmpeg -y -loglevel error -i the-nearest-you-master.mp4 -i mix.wav -map 0:v -map 1:a -map 0:s -vf $F $X -pass 2 -c:a aac -b:a 160k -c:s mov_text -metadata:s:s:0 language=eng -metadata:s:a:0 language=eng -metadata title="The Nearest You" -movflags +faststart the-nearest-you-1080p.mp4;;
 high)    cd $W; ffmpeg -y -loglevel error -i the-nearest-you-master.mp4 -i mix.wav -map 0:v -map 1:a -map 0:s -vf format=yuv420p10le,hqdn3d=1.2:1:2.5:2.5,format=yuv420p -c:v libx264 -preset medium -tune film -aq-mode 3 -b:v 2300k -maxrate 9M -bufsize 18M -c:a aac -b:a 256k -c:s mov_text -metadata:s:s:0 language=eng -metadata:s:a:0 language=eng -metadata title="The Nearest You" -movflags +faststart the-nearest-you-1080p-high.mp4;;
esac
