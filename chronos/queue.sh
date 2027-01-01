#!/bin/bash
# renders final plates for every entry listed in $W/queue.txt, in order; safe to restart (finished plates are skipped).  entries: <scene> or hands:<scene>
W=${CHRONOS_WORK:-/tmp/claude-0/s/776947858829/scratchpad}; cd "$(dirname "$0")"
while true; do n=$(grep -v '^#' $W/queue.txt | head -1); [ -z "$n" ] && { sleep 20; continue; }; [ "$n" = end ] && break; echo "START $n $(date +%T)"
  case $n in hands:*) s=${n#hands:}; nice -n 12 ./r.sh watch L $s 0 1 20; nice -n 12 ./r.sh watch L $s 1,2,3,4,5,6 .6 12; nice -n 12 ./r.sh watch R $s 0,1,2,3,4 .7 16;; *) nice -n 12 ./r.sh $n plates 0/1;; esac
  echo "DONE $n $(date +%T)"; sed -i "0,/^$n$/s//# $n/" $W/queue.txt; done
