#!/usr/bin/env bash
# Runs the real game headless and records what OpenAL would send to the speakers.
#   tools/stage/run.sh OUTPUT_DIR [scenes] [places]      VANILLA=true records plain Minecraft instead
# Needs Xvfb and a software OpenGL driver (Mesa llvmpipe).
set -euo pipefail
out=$(mkdir -p "$1" && cd "$1" && pwd)
rm -f "$out"/stage.wav "$out"/stage.json "$out"/sheet_*.png
scenes=${2:-acoustics,interaction}
places=${3:-forest,plains,jungle,swamp,ocean,snow,cave}
cat > "$out/alsoft.conf" <<CONF
[general]
drivers = wave
channels = stereo
sample-type = int16
frequency = 44100
[wave]
file = $out/stage.wav
CONF
cd "$(dirname "$0")/../.."
export ALSOFT_CONF="$out/alsoft.conf" ALSOFT_DRIVERS=wave LIBGL_ALWAYS_SOFTWARE=1
exec xvfb-run -a -s "-screen 0 854x480x24" ./gradlew runClientGameTest --console=plain \
	"-Pstage.scenes=$scenes" "-Pstage.places=$places" "-Pstage.wave=$out/stage.wav" "-Pstage.vanilla=${VANILLA:-false}" > "$out/run.log" 2>&1
