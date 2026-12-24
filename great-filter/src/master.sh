#!/usr/bin/env bash
# Joins rendered chunks, masters the soundtrack, writes the final films.
#   bash src/master.sh audio|full|web
set -euo pipefail
cd "$(dirname "$0")/.."
B=build; mkdir -p "$B"
FF="ffmpeg -hide_banner -loglevel error -y"
case "${1:-full}" in
  audio) # -14 LUFS, peaks held under -1 dBTP
    I=$(ffmpeg -hide_banner -nostats -i $B/score_raw.wav -af ebur128 -f null - 2>&1 | awk '/I:/{v=$2} END{print v}')
    G=$(python3 -c "print(round(-14 - ($I), 2))")
    $FF -i $B/score_raw.wav -af "volume=${G}dB,aresample=192000,alimiter=limit=0.84:attack=2:release=60:level=false,aresample=48000" -c:a pcm_s24le $B/score.wav ;;
  full|web)
    ls "$PWD"/$B/seg/seg_*.mkv | grep -v tmp | sed "s/.*/file '&'/" > $B/list.txt
    CREDIT="Voice: Paul M. Sutter, Ask a Spaceman ep. 240 (365 Days of Astronomy, CC BY-NC 4.0), edited, no endorsement implied. Music: Holst, The Planets, United States Air Force Heritage of America Band (public domain). Sound effects: Freesound recordists (CC0, CC BY 3.0) and NASA. Not for commercial use."
    META="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart -metadata title=The\ Great\ Filter -metadata comment='$CREDIT'"
    if [ "$1" = full ]; then
      eval $FF -f concat -safe 0 -i $B/list.txt -i $B/score.wav -map 0:v -map 1:a -vf format=yuv420p -c:v libx264 -preset fast -crf 20 -aq-mode 3 -maxrate 24M -bufsize 30M -c:a aac -b:a 256k $META -shortest $B/the-great-filter.mp4
    else # light denoise so the bits go to the drawing, not the grain; two passes to a fixed size
      V="-vf hqdn3d=2.2:1.6:3.5:3,format=yuv420p -c:v libx264 -preset medium -b:v 1850k -maxrate 6M -bufsize 9M -aq-mode 3"
      eval $FF -f concat -safe 0 -i $B/list.txt $V -pass 1 -passlogfile $B/2p -an -f null /dev/null
      eval $FF -f concat -safe 0 -i $B/list.txt -i $B/score.wav -map 0:v -map 1:a $V -pass 2 -passlogfile $B/2p -c:a aac -b:a 160k $META -shortest $B/web.mp4
    fi ;;
esac
