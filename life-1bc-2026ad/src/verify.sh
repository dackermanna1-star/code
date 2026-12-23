#!/bin/bash
# checks on the finished file; the parts run side by side
f=${1:-../life-1bc-2026ad.mp4}; cd "$(dirname "$0")"
(ffprobe -v error -count_packets -show_entries stream=codec_name,width,height,r_frame_rate,nb_read_packets,pix_fmt,color_range,color_space,duration:format=duration,size,bit_rate -of default=nw=1 "$f" > ../v1.txt) &
(ffmpeg -hide_banner -nostats -i "$f" -vf "blackdetect=d=0.1:pix_th=0.02,freezedetect=n=-60dB:d=0.15" -an -f null - 2>&1 | grep -E "black_start|freeze_" > ../v2.txt) &
(ffmpeg -hide_banner -nostats -i "$f" -vn -af ebur128=peak=true:framelog=quiet -f null - 2>&1 | grep -E " I:|LRA:|Peak:" > ../v3.txt) &
wait; cat ../v1.txt; echo "-- black / frozen"; cat ../v2.txt; echo "-- loudness"; cat ../v3.txt
