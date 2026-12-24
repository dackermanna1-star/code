#!/bin/bash
# import all props in parallel
cd "$(dirname "$0")"; python3 -c "import props;print('\n'.join(props.P))" | shuf --random-source=<(yes) | xargs -P4 -n12 python3 props.py 2>&1 | grep -E '^PROP'
