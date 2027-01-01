#!/bin/bash
# renders final plates for every scene listed in $W/queue.txt, in order; safe to restart (finished plates are skipped)
W=${CHRONOS_WORK:-/tmp/claude-0/s/776947858829/scratchpad}; cd "$(dirname "$0")"
while true; do n=$(grep -v '^#' $W/queue.txt | head -1); [ -z "$n" ] && { sleep 20; continue; }; [ "$n" = end ] && break; echo "START $n $(date +%T)"; nice -n 12 ./r.sh $n plates 0/1; echo "DONE $n $(date +%T)"; sed -i "0,/^$n$/s//# $n/" $W/queue.txt; done
