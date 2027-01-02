#!/bin/bash
# go.sh <name> [clips shots]: build + three.js sheet into WORK/<name>.jpg
D=$(dirname $(realpath $0)); $D/job.sh $1 $1; $D/see.sh $1 "${2:-idle:0@20,idle:.3@90,idle:0@180,walk:0@60,walk:.5@20,walk:.3@200,talk:.3@20}" $1.jpg "${3:-w=280&h=560&c=7}"
