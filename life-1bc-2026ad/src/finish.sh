#!/bin/bash
# finish.sh parts FIRST LAST : composite a range of frames in four parallel parts (kept in ../seg)
# finish.sh join LAST OUT    : join the parts from frame 0 to LAST, add the score, encode
cd "$(dirname "$0")"; mkdir -p ../seg; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
if [ "$1" = parts ]; then
  n=$(( ($3-$2+1+3)/4 ))
  for k in 0 1 2 3; do a=$(($2+k*n)); b=$((a+n-1)); [ $b -gt $3 ] && b=$3
    f=../seg/$(printf %04d $a); (../env/bin/python comp.py ../out $f.tmp.mkv $a-$b > $f.log 2>&1 && mv $f.tmp.mkv $f.mkv) & done; wait
else
  for f in $(ls ../seg/ | grep -E '^[0-9]{4}\.mkv$' | sort); do echo "file '$f'"; done > ../seg/list.txt; d=$(echo "($2+1)/30" | bc -l)
  ffmpeg -y -loglevel error -f concat -safe 0 -i ../seg/list.txt -i ../aud/life.wav -map 0:v -map 1:a -c:v libx264 -preset ${PRESET:-slow} -crf ${CRF:-16} -profile:v high -pix_fmt yuv420p -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 320k -t $d -movflags +faststart "$3" && ls -la "$3"
fi
