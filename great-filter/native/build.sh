#!/usr/bin/env bash
# Compiles the float compositor against the headers that ship with node.
set -euo pipefail
cd "$(dirname "$0")"
INC="$(dirname "$(dirname "$(readlink -f "$(command -v node)")")")/include/node"
g++ -O3 -march=native -ffast-math -std=c++17 -shared -fPIC -I"$INC" compositor.cc -o compositor.node
echo "built native/compositor.node"
