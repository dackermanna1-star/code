#!/bin/bash
# Build the film once the narration is recorded.  build.sh times | stems | picture | master | web | high | light
set -e; cd "$(dirname "$0")"; W=/opt/m/work; L=240; P=${P:-4}; N=$(python3 -c "from times import END; print(-(-int(END*24)//$L))"); T="The Man Who Erased Himself"; F=the-man-who-erased-himself; export OMP_NUM_THREADS=1 LP_NUM_THREADS=1 NUMBA_NUM_THREADS=1
META=(-metadata:s:s:0 language=eng -metadata:s:a:0 language=eng -metadata title="$T" -movflags +faststart)
case $1 in
 times)   python3 film.py json; python3 subs.py;;
 stems)   printf '%s\n' fx{1..8} m{1..8} | xargs -P $P -I{} python3 sound.py {}; python3 sound.py mix;;
 picture) mkdir -p $W/seg; seq ${FROM:-0} ${TO:-$((N-1))} | while read i; do [ -f $W/seg/$(printf %03d $i).mkv ] || echo $i; done | xargs -P $P -I{} python3 film.py chunk {} $L $W/seg;;      # finished parts are kept
 master)  for i in $(seq -f %03g 0 $((N-1))); do echo "file '$W/seg/$i.mkv'"; done > $W/seg/list.txt
          ffmpeg -y -loglevel error -f concat -safe 0 -i $W/seg/list.txt -i $W/mix.wav -i ../$F.en.srt -map 0:v -map 1:a -map 2 -c:v copy -c:a aac -b:a 320k -c:s mov_text "${META[@]}" $W/$F-master.mp4;;
 web)     D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $W/$F-master.mp4); K=$(python3 -c "print(int((${MB:-96}*8000-160*$D)/$D))"); cd $W; echo "$K kbit/s"      # small enough for the repository
          V=format=yuv420p10le,hqdn3d=2:1.5:5:5,format=yuv420p; X="-c:v libx264 -preset slow -tune film -aq-mode 3 -aq-strength 1.1 -bf 5 -b:v ${K}k -maxrate 6M -bufsize 12M"
          ffmpeg -y -loglevel error -i $F-master.mp4 -map 0:v -vf $V $X -pass 1 -passlogfile web -an -f null /dev/null
          ffmpeg -y -loglevel error -i $F-master.mp4 -i mix.wav -map 0:v -map 1:a -map 0:s -vf $V $X -pass 2 -passlogfile web -c:a aac -b:a 160k -c:s mov_text "${META[@]}" $F-1080p.mp4;;
 high)    cd $W; ffmpeg -y -loglevel error -i $F-master.mp4 -i mix.wav -map 0:v -map 1:a -map 0:s -vf format=yuv420p10le,hqdn3d=1.2:1:2.5:2.5,format=yuv420p -c:v libx264 -preset medium -tune film -aq-mode 3 -b:v 2200k -maxrate 9M -bufsize 18M -c:a aac -b:a 256k -c:s mov_text "${META[@]}" $F-1080p-high.mp4;;
 light)   cd $W; ffmpeg -y -loglevel error -i $F-master.mp4 -i mix.wav -map 0:v -map 1:a -map 0:s -vf scale=1280:720:flags=lanczos,hqdn3d=2:1.5:4:4 -c:v libx264 -preset medium -tune film -crf 24 -maxrate 2500k -bufsize 5M -c:a aac -b:a 160k -c:s mov_text "${META[@]}" $F-720p.mp4;;
esac
