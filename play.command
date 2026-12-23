#!/bin/bash
# starts a local web server for the game and opens it in the default browser
cd "$(dirname "$0")"
PORT=8000
while lsof -i ":$PORT" >/dev/null 2>&1; do PORT=$((PORT+1)); done
(sleep 1; open "http://localhost:$PORT") &
exec python3 -m http.server "$PORT"
