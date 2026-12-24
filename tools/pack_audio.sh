#!/bin/sh
# Trim/normalise the public-domain NPS Yellowstone recordings.  pack_audio.sh <raw/snd> <assets>
# https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm
S=$1; D=$2; mkdir -p "$D"; ff() { ffmpeg -v error -y "$@"; }
# the dawn chorus without its three metallic trills (3-6 s, 32-35 s, 49-52 s) and the flat piping at 46 s, and without the ticking above 6 kHz
ff -i $S/dawn.mp3 -filter_complex "[0]atrim=6.2:32.2,asetpts=N/SR/TB[a];[0]atrim=35.2:45.3,asetpts=N/SR/TB[b];[a][b]acrossfade=d=1.5,highpass=f=600,lowpass=f=5000,lowpass=f=5400,volume=15dB,alimiter=limit=.8" -ac 1 -b:a 80k "$D/s_chorus.mp3" &
ff -ss 60 -t 60 -i $S/windtrees.mp3  -af "highpass=f=70,volume=6dB,alimiter=limit=.8"    -ac 2 -b:a 96k "$D/s_wind.mp3" &
# the fire, joined around three hard pops
ff -i $S/fire2.mp3 -filter_complex "[0]atrim=7.5:25.5,asetpts=N/SR/TB[a];[0]atrim=31.8:51,asetpts=N/SR/TB[b];[a][b]acrossfade=d=1.5,highpass=f=60,volume=4dB,alimiter=limit=.85" -ac 2 -b:a 96k "$D/s_fire.mp3" &
ff -ss 0  -t 12 -i $S/raven.mp3      -af "highpass=f=300,volume=11dB,alimiter=limit=.8"  -ac 1 -b:a 64k "$D/s_raven.mp3" &
ff -ss 1  -t 16 -i $S/robin.mp3      -af "highpass=f=1100,volume=10dB,alimiter=limit=.8" -ac 1 -b:a 64k "$D/s_robin.mp3" &
ff -ss 0  -t 12 -i $S/grouse.mp3     -af "volume=10dB,alimiter=limit=.8"                 -ac 1 -b:a 64k "$D/s_grouse.mp3" &
ff -ss 2  -t 26 -i $S/growler.mp3    -af "volume=3dB,alimiter=limit=.9"                  -ac 2 -b:a 96k "$D/s_roar.mp3" &
wait
