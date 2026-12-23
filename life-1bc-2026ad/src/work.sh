#!/bin/bash
# work.sh W H : pulls chunks from jobs.txt until none are left (safe to run several at once, resumable)
cd "$(dirname "$0")"; mkdir -p ../out ../out/lock
while read -r s spp a b; do
  mkdir "../out/lock/$s-$a" 2>/dev/null || continue
  ../env/bin/python render.py $s ../out $1 $2 $spp $a-$b 2>&1 | grep -E "Error|raise|^F " | sed "s/^/$s /"
done < jobs.txt
echo WORKER DONE
