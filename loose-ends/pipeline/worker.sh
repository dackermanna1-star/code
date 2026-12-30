#!/bin/bash
# sequential queue: runs q/NNN_name.sh in order, moves to q/done
cd /tmp/claude-0/s/580219458783/scratchpad; mkdir -p q/done q/log
while true; do
  n=$(ls q/*.sh 2>/dev/null | head -1)
  if [ -z "$n" ]; then sleep 2; continue; fi
  b=$(basename $n .sh); mv $n q/running_$b; echo "$(date +%T) start $b" >> q/log/worker.log
  bash q/running_$b > q/log/$b.log 2>&1; echo "$(date +%T) end $b rc=$?" >> q/log/worker.log; mv q/running_$b q/done/$b
done
