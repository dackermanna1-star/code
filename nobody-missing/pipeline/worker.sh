#!/bin/bash
# runs q/*.sh one at a time, in name order
cd /tmp/claude-0/s/580219458783/scratchpad
while true; do f=$(ls derry/q/*.sh 2>/dev/null | head -1); if [ -z "$f" ]; then sleep 1; continue; fi; b=$(basename $f .sh); mv $f derry/q/log/$b.run; bash derry/q/log/$b.run > derry/q/log/$b.log 2>&1; echo "EXIT $?" >> derry/q/log/$b.log; mv derry/q/log/$b.run derry/q/done/$b.sh; done
