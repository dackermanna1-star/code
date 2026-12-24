#!/bin/sh
# Trim/normalise the public-domain NPS Yellowstone recordings.  pack_audio.sh <raw/snd> <assets>
# https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm
S=$1; D=$2; mkdir -p "$D"; ff() { ffmpeg -v error -y "$@"; }
ff -ss 4  -t 54 -i $S/dawn.mp3       -af "highpass=f=700,volume=11dB,alimiter=limit=.8"  -ac 1 -b:a 80k "$D/s_chorus.mp3" &
ff -ss 1  -t 35 -i $S/birdchorus.mp3 -af "highpass=f=1200,volume=9dB,alimiter=limit=.8"  -ac 1 -b:a 72k "$D/s_marsh.mp3" &
ff -ss 60 -t 60 -i $S/windtrees.mp3  -af "highpass=f=70,volume=6dB,alimiter=limit=.8"    -ac 2 -b:a 96k "$D/s_wind.mp3" &
ff -ss 6  -t 45 -i $S/fire2.mp3      -af "highpass=f=60,volume=4dB,alimiter=limit=.85"   -ac 2 -b:a 96k "$D/s_fire.mp3" &
ff -ss 0  -t 12 -i $S/raven.mp3      -af "highpass=f=300,volume=11dB,alimiter=limit=.8"  -ac 1 -b:a 64k "$D/s_raven.mp3" &
ff -ss 1  -t 16 -i $S/robin.mp3      -af "highpass=f=1100,volume=10dB,alimiter=limit=.8" -ac 1 -b:a 64k "$D/s_robin.mp3" &
ff -ss 0  -t 15 -i $S/solitaire.mp3  -af "highpass=f=1100,volume=11dB,alimiter=limit=.8" -ac 1 -b:a 64k "$D/s_solitaire.mp3" &
ff -ss 0  -t 12 -i $S/grouse.mp3     -af "volume=10dB,alimiter=limit=.8"                 -ac 1 -b:a 64k "$D/s_grouse.mp3" &
ff -ss 2  -t 26 -i $S/growler.mp3    -af "volume=3dB,alimiter=limit=.9"                  -ac 2 -b:a 96k "$D/s_roar.mp3" &
wait
